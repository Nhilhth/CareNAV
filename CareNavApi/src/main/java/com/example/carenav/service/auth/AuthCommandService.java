package com.example.carenav.service.auth;

import com.example.carenav.common.exception.AuthException;
import com.example.carenav.config.AuthProperties;
import com.example.carenav.repository.database.auth.PendingRegistrationEntity;
import com.example.carenav.repository.database.auth.PendingRegistrationRepository;
import com.example.carenav.repository.database.auth.RefreshTokenEntity;
import com.example.carenav.repository.database.auth.RefreshTokenRepository;
import com.example.carenav.repository.database.patients.AccountStatus;
import com.example.carenav.repository.database.patients.PatientsEntity;
import com.example.carenav.repository.database.patients.PatientsRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Mỗi method là MỘT transaction ngắn. AuthUseCaseService KHÔNG @Transactional để khi use case
 * ném exception (vd OTP sai) thì bộ đếm đã được commit ở bước trước, không bị rollback.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuthCommandService {

    private final PatientsRepository patientsRepo;
    private final PendingRegistrationRepository pendingRepo;
    private final RefreshTokenRepository refreshRepo;
    private final AuthProperties props;

    // ================= Đăng ký =================

    /** Upsert: xóa các đăng ký tạm cũ trùng email/SĐT rồi lưu bản mới (cùng transaction) */
    @Transactional
    public PendingRegistrationEntity replacePending(List<UUID> oldIds, PendingRegistrationEntity pending) {
        if (!oldIds.isEmpty()) {
            pendingRepo.deleteAllByIdInBatch(oldIds);
        }
        return pendingRepo.save(pending);
    }

    /** Gửi lại OTP: kiểm tra cooldown/giới hạn dưới khóa dòng nên không bị spam song song */
    @Transactional
    public PendingRegistrationEntity refreshOtp(UUID id, String otpHash, Instant otpExpiresAt, Instant now) {
        PendingRegistrationEntity p = lockPending(id);
        if (p.getExpiresAt().isBefore(now)) {
            throw new AuthException(HttpStatus.GONE, "REGISTRATION_EXPIRED",
                    "Phiên đăng ký đã hết hạn, vui lòng đăng ký lại");
        }
        if (p.getLastSentAt().plus(props.getResendCooldown()).isAfter(now)) {
            throw new AuthException(HttpStatus.TOO_MANY_REQUESTS, "OTP_TOO_FREQUENT",
                    "Vui lòng đợi trước khi yêu cầu gửi lại OTP");
        }
        if (p.getResendCount() >= props.getOtpMaxResends()) {
            throw new AuthException(HttpStatus.TOO_MANY_REQUESTS, "OTP_RESEND_LIMIT",
                    "Đã vượt quá số lần gửi lại OTP, vui lòng đăng ký lại sau");
        }
        p.setOtpHash(otpHash);
        p.setOtpExpiresAt(otpExpiresAt);
        p.setOtpAttempts(0);
        p.setResendCount(p.getResendCount() + 1);
        p.setLastSentAt(now);
        return p;
    }

    /**
     * Đếm lượt thử TRƯỚC khi so sánh OTP (dưới khóa dòng).
     * Nếu đếm sau, kẻ tấn công gửi hàng loạt request song song sẽ vượt qua giới hạn.
     */
    @Transactional
    public PendingRegistrationEntity consumeOtpAttempt(UUID id) {
        PendingRegistrationEntity p = lockPending(id);
        p.setOtpAttempts(p.getOtpAttempts() + 1);
        return p;
    }

    @Transactional
    public void deletePending(UUID id) {
        pendingRepo.deleteById(id);
    }

    /** Tạo tài khoản chính thức + ghi nhận điều khoản + xóa đăng ký tạm: một transaction duy nhất */
    @Transactional
    public PatientsEntity completeRegistration(UUID id) {
        PendingRegistrationEntity p = lockPending(id);
        Instant verifiedAt = Instant.now();
        boolean verifiedViaEmail = p.getEmail() != null;   // cùng quy tắc chọn kênh với AuthUseCaseService.channelOf
        PatientsEntity patient = PatientsEntity.builder()
                .fullName(p.getFullName())
                .email(p.getEmail())
                .phone(p.getPhone())
                .dateOfBirth(p.getDateOfBirth())
                .gender(p.getGender())
                .passwordHash(p.getPasswordHash())
                .accountStatus(AccountStatus.ACTIVE)
                .emailVerifiedAt(verifiedViaEmail ? verifiedAt : null)
                .phoneVerifiedAt(verifiedViaEmail ? null : verifiedAt)
                .termsVersion(p.getTermsVersion())
                .termsAcceptedAt(p.getTermsVersion() != null ? p.getCreatedAt() : null)
                .build();
        try {
            patientsRepo.saveAndFlush(patient);   // unique constraint chặn race condition
        } catch (DataIntegrityViolationException e) {
            throw new AuthException(HttpStatus.CONFLICT, "ACCOUNT_EXISTS", "Tài khoản đã tồn tại");
        }
        pendingRepo.delete(p);
        return patient;
    }

    // ================= Đăng nhập =================

    @Transactional
    public void recordFailedLogin(Long patientId) {
        patientsRepo.incrementFailedLogin(patientId);
        patientsRepo.lockIfExceeded(patientId, props.getLoginMaxFailures(),
                Instant.now().plus(props.getLoginLockDuration()));
    }

    @Transactional
    public void resetLoginFailures(Long patientId) {
        patientsRepo.resetLoginFailures(patientId);
    }

    // ================= Refresh token =================

    @Transactional
    public void saveRefreshToken(RefreshTokenEntity token) {
        refreshRepo.save(token);
    }

    /**
     * Xoay vòng token: thu hồi token cũ và lưu token mới trong cùng transaction.
     * @return false nếu token cũ đã bị thu hồi (dùng lại / race) → caller thu hồi cả family
     */
    @Transactional
    public boolean rotateRefreshToken(Long oldTokenId, RefreshTokenEntity newToken) {
        if (refreshRepo.revokeIfActive(oldTokenId, Instant.now()) == 0) {
            return false;
        }
        refreshRepo.save(newToken);
        return true;
    }

    @Transactional
    public void revokeFamily(String familyId) {
        refreshRepo.revokeFamily(familyId, Instant.now());
    }

    @Transactional
    public void revokeRefreshToken(String tokenHash) {
        refreshRepo.revokeByHash(tokenHash, Instant.now());
    }

    // ================= Dọn dẹp định kỳ (cần @EnableScheduling) =================

    @Scheduled(cron = "0 0 * * * *")
    @Transactional
    public void purgeExpired() {
        Instant now = Instant.now();
        int p = pendingRepo.deleteExpired(now);
        int t = refreshRepo.deleteExpired(now);
        log.info("Purged {} pending registrations, {} refresh tokens", p, t);
    }

    // ================= helper =================

    private PendingRegistrationEntity lockPending(UUID id) {
        return pendingRepo.findByIdForUpdate(id).orElseThrow(() ->
                new AuthException(HttpStatus.BAD_REQUEST, "INVALID_REGISTRATION",
                        "Phiên đăng ký không tồn tại hoặc đã hoàn tất"));
    }
}
