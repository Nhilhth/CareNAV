package com.example.carenav.service.auth;

import com.example.carenav.controller.api.auth.AuthDto.*;
import com.example.carenav.common.exception.AuthException;
import com.example.carenav.config.AuthProperties;
import com.example.carenav.repository.database.auth.PendingRegistrationEntity;
import com.example.carenav.repository.database.auth.RefreshTokenEntity;
import com.example.carenav.repository.database.patients.AccountStatus;
import com.example.carenav.repository.database.patients.PatientsEntity;
import com.example.carenav.security.JwtTokenProvider;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

/**
 * Điều phối nghiệp vụ. Cố ý KHÔNG đặt @Transactional ở lớp này:
 * từng thao tác ghi nằm trong AuthCommandService (mỗi cái một transaction).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuthUseCaseService {

    private final AuthQueryService query;
    private final AuthCommandService command;
    private final AuthCryptoService crypto;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwt;
    private final OtpSender otpSender;
    private final AuthProperties props;

    /** hash giả để thời gian phản hồi như nhau khi tài khoản không tồn tại */
    private String dummyHash;

    @PostConstruct
    void init() {
        dummyHash = passwordEncoder.encode("carenav-dummy-password");
    }

    // ===================== ĐĂNG KÝ =====================

    public RegisterResponse register(RegisterRequest req) {
        String email = normalizeEmail(req.email());
        String phone = normalizePhone(req.phone());
        requireContact(email, phone);

        if (req.termsVersion() != null && !props.getCurrentTermsVersion().equals(req.termsVersion())) {
            throw new AuthException(HttpStatus.UNPROCESSABLE_ENTITY, "TERMS_VERSION_MISMATCH",
                    "Phiên bản điều khoản không hợp lệ hoặc đã thay đổi");
        }
        if (query.existsPatientByEmailOrPhone(email, phone)) {
            throw new AuthException(HttpStatus.CONFLICT, "ACCOUNT_EXISTS", "Email hoặc số điện thoại đã được đăng ký");
        }

        Instant now = Instant.now();
        List<PendingRegistrationEntity> active = query.findPendingByEmailOrPhone(email, phone).stream()
                .filter(p -> p.getExpiresAt().isAfter(now))
                .toList();

        // Đăng ký lại khi còn bản ghi tạm được tính như một lần gửi lại OTP (chống spam)
        int resendCount = 0;
        for (PendingRegistrationEntity e : active) {
            if (e.getLastSentAt().plus(props.getResendCooldown()).isAfter(now)) {
                throw new AuthException(HttpStatus.TOO_MANY_REQUESTS, "OTP_TOO_FREQUENT",
                        "Vui lòng đợi trước khi gửi lại OTP");
            }
            resendCount = Math.max(resendCount, e.getResendCount() + 1);
        }
        if (resendCount > props.getOtpMaxResends()) {
            throw new AuthException(HttpStatus.TOO_MANY_REQUESTS, "OTP_RESEND_LIMIT",
                    "Đã vượt quá số lần gửi OTP, vui lòng thử lại sau");
        }

        String otp = crypto.generateOtp();
        UUID id = UUID.randomUUID();
        PendingRegistrationEntity pending = PendingRegistrationEntity.builder()
                .id(id)
                .fullName(req.fullName().trim())
                .email(email)
                .phone(phone)
                .dateOfBirth(req.dob())
                .gender(req.gender())
                .passwordHash(passwordEncoder.encode(req.password()))
                .termsVersion(req.termsVersion())
                .otpHash(crypto.hashOtp(id, otp))
                .otpExpiresAt(now.plus(props.getOtpTtl()))
                .resendCount(resendCount)
                .lastSentAt(now)
                .expiresAt(now.plus(props.getPendingTtl()))
                .createdAt(now)
                .build();

        command.replacePending(active.stream().map(PendingRegistrationEntity::getId).toList(), pending);

        try {
            deliverOtp(pending, otp);
        } catch (AuthException e) {
            command.deletePending(id);   // gửi thất bại → không giữ đăng ký treo
            throw e;
        }
        return new RegisterResponse(channelOf(pending).name(),
                props.getOtpTtl().toSeconds(), props.getResendCooldown().toSeconds());
    }

    /** POST /auth/verify */
    public PatientResponse verify(VerifyRequest req) {
        PendingRegistrationEntity found = findPendingOrThrow(req.email(), req.phone());
        UUID id = found.getId();
        Instant now = Instant.now();
        int max = props.getOtpMaxAttempts();

        // Đếm lượt thử trước (atomic, dưới khóa dòng), sau đó mới so sánh OTP
        PendingRegistrationEntity p = command.consumeOtpAttempt(id);

        if (p.getExpiresAt().isBefore(now)) {
            command.deletePending(id);
            throw new AuthException(HttpStatus.GONE, "REGISTRATION_EXPIRED",
                    "Phiên đăng ký đã hết hạn, vui lòng đăng ký lại");
        }
        if (p.getOtpAttempts() > max) {
            command.deletePending(id);
            throw tooManyOtpAttempts();
        }
        if (p.getOtpExpiresAt().isBefore(now)) {
            throw new AuthException(HttpStatus.GONE, "OTP_EXPIRED", "OTP đã hết hạn, vui lòng yêu cầu gửi lại");
        }
        if (!crypto.matchesOtp(id, req.otp(), p.getOtpHash())) {
            if (p.getOtpAttempts() >= max) {
                command.deletePending(id);
                throw tooManyOtpAttempts();
            }
            throw new AuthException(HttpStatus.BAD_REQUEST, "OTP_INVALID",
                    "OTP không chính xác. Bạn còn " + (max - p.getOtpAttempts()) + " lần thử");
        }

        PatientsEntity patient = command.completeRegistration(id);
        return new PatientResponse(patient.getPatientId(), patient.getFullName(), patient.getEmail(),
                patient.getPhone(), patient.getDateOfBirth(), patient.getGender());
    }

    public RegisterResponse resendOtp(ResendOtpRequest req) {
        PendingRegistrationEntity found = findPendingOrThrow(req.email(), req.phone());
        Instant now = Instant.now();
        String otp = crypto.generateOtp();
        PendingRegistrationEntity p = command.refreshOtp(
                found.getId(),
                crypto.hashOtp(found.getId(), otp),
                now.plus(props.getOtpTtl()),
                now);
        deliverOtp(p, otp);
        return new RegisterResponse(channelOf(p).name(),
                props.getOtpTtl().toSeconds(), props.getResendCooldown().toSeconds());
    }

    // ===================== ĐĂNG NHẬP =====================

    public TokenResponse login(LoginRequest req) {
        Optional<PatientsEntity> found = query.findPatientByIdentifier(normalizeIdentifier(req.identifier()));

        if (found.isEmpty() || found.get().getPasswordHash() == null) {
            passwordEncoder.matches(req.password(), dummyHash);   // cân bằng thời gian, chống timing attack
            throw invalidCredentials();
        }
        PatientsEntity patient = found.get();
        Instant now = Instant.now();

        boolean tempLocked = patient.getLockedUntil() != null && patient.getLockedUntil().isAfter(now);
        if (patient.getAccountStatus() != AccountStatus.ACTIVE || tempLocked) {
            throw new AuthException(HttpStatus.FORBIDDEN, "ACCOUNT_LOCKED",
                    "Tài khoản đang bị khóa. Vui lòng thử lại sau hoặc liên hệ hỗ trợ");
        }
        if (patient.getLockedUntil() != null) {
            command.resetLoginFailures(patient.getPatientId());   // hết thời gian khóa tạm
        }

        if (!passwordEncoder.matches(req.password(), patient.getPasswordHash())) {
            command.recordFailedLogin(patient.getPatientId());
            throw invalidCredentials();
        }
        if (patient.getFailedLoginAttempts() > 0) {
            command.resetLoginFailures(patient.getPatientId());
        }

        String rawRefresh = crypto.generateRefreshToken();
        command.saveRefreshToken(newRefreshEntity(patient.getPatientId(), UUID.randomUUID().toString(), rawRefresh, now));
        return buildTokenResponse(patient.getPatientId(), rawRefresh);
    }

    // ===================== ĐĂNG XUẤT =====================

    /** Idempotent: token không tồn tại / đã thu hồi vẫn trả 200 */
    public void logout(LogoutRequest req) {
        command.revokeRefreshToken(crypto.sha256(req.refreshToken()));
    }

    // ===================== REFRESH TOKEN =====================

    public TokenResponse refresh(RefreshRequest req) {
        Instant now = Instant.now();
        RefreshTokenEntity old = query.findRefreshTokenByHash(crypto.sha256(req.refreshToken()))
                .orElseThrow(this::invalidRefresh);

        if (old.getRevokedAt() != null) {
            // Token đã xoay vòng/đăng xuất mà vẫn bị dùng lại → nghi bị đánh cắp → thu hồi cả family
            command.revokeFamily(old.getFamilyId());
            throw invalidRefresh();
        }
        if (old.getExpiresAt().isBefore(now)) {
            throw invalidRefresh();
        }

        boolean active = query.findPatientById(old.getPatientId())
                .map(p -> p.getAccountStatus() == AccountStatus.ACTIVE)
                .orElse(false);
        if (!active) {
            command.revokeFamily(old.getFamilyId());
            throw invalidRefresh();
        }

        String rawNew = crypto.generateRefreshToken();
        boolean rotated = command.rotateRefreshToken(old.getId(),
                newRefreshEntity(old.getPatientId(), old.getFamilyId(), rawNew, now));
        if (!rotated) {   // bị dùng song song / dùng lại
            command.revokeFamily(old.getFamilyId());
            throw invalidRefresh();
        }
        return buildTokenResponse(old.getPatientId(), rawNew);
    }

    // ===================== helper =====================

    /** Ưu tiên email (rẻ hơn SMS); chỉ có phone thì gửi SMS. Muốn đổi ưu tiên chỉ cần sửa 2 method này. */
    private static OtpSender.Channel channelOf(PendingRegistrationEntity p) {
        return p.getEmail() != null ? OtpSender.Channel.EMAIL : OtpSender.Channel.SMS;
    }

    private void deliverOtp(PendingRegistrationEntity p, String otp) {
        OtpSender.Channel channel = channelOf(p);
        String destination = channel == OtpSender.Channel.EMAIL ? p.getEmail() : p.getPhone();
        try {
            otpSender.sendOtp(channel, destination, otp);
        } catch (Exception ex) {
            log.error("Gửi OTP thất bại", ex);
            throw new AuthException(HttpStatus.SERVICE_UNAVAILABLE, "OTP_SEND_FAILED",
                    "Không thể gửi OTP lúc này, vui lòng thử lại sau");
        }
    }

    private RefreshTokenEntity newRefreshEntity(Long patientId, String familyId, String raw, Instant now) {
        return RefreshTokenEntity.builder()
                .tokenHash(crypto.sha256(raw))
                .patientId(patientId)
                .familyId(familyId)
                .createdAt(now)
                .expiresAt(now.plus(props.getRefreshTokenTtl()))
                .build();
    }

    private TokenResponse buildTokenResponse(Long patientId, String rawRefresh) {
        return new TokenResponse(jwt.generateAccessToken(patientId), rawRefresh, "Bearer",
                props.getAccessTokenTtl().toSeconds());
    }

    private AuthException invalidCredentials() {
        return new AuthException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Thông tin đăng nhập không chính xác");
    }

    private AuthException invalidRefresh() {
        return new AuthException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN",
                "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại");
    }

    private AuthException tooManyOtpAttempts() {
        return new AuthException(HttpStatus.TOO_MANY_REQUESTS, "OTP_ATTEMPTS_EXCEEDED",
                "Nhập sai OTP quá số lần cho phép, vui lòng đăng ký lại");
    }

    /** blank → null (coi như không cung cấp) */
    private static String normalizeEmail(String email) {
        return (email == null || email.isBlank()) ? null : email.trim().toLowerCase(Locale.ROOT);
    }

    /** +84912345678 / 0912 345 678 → 0912345678; blank → null */
    private static String normalizePhone(String phone) {
        if (phone == null || phone.isBlank()) return null;
        String p = phone.replaceAll("[\\s.\\-]", "");
        return p.startsWith("+84") ? "0" + p.substring(3) : p;
    }

    private static void requireContact(String email, String phone) {
        if (email == null && phone == null) {
            throw new AuthException(HttpStatus.UNPROCESSABLE_ENTITY, "CONTACT_REQUIRED",
                    "Cần cung cấp ít nhất email hoặc phone");
        }
    }

    /** Không tiết lộ lý do cụ thể: không tìm thấy / sai danh tính đều trả cùng một lỗi */
    private PendingRegistrationEntity findPendingOrThrow(String rawEmail, String rawPhone) {
        String email = normalizeEmail(rawEmail);
        String phone = normalizePhone(rawPhone);
        requireContact(email, phone);
        return query.findPendingByContact(email, phone).orElseThrow(() ->
                new AuthException(HttpStatus.BAD_REQUEST, "INVALID_REGISTRATION",
                        "Phiên đăng ký không tồn tại hoặc đã hoàn tất"));
    }

    private static String normalizeIdentifier(String identifier) {
        return identifier.contains("@") ? normalizeEmail(identifier) : normalizePhone(identifier.trim());
    }
}
