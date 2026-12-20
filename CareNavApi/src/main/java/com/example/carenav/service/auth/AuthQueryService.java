package com.example.carenav.service.auth;

import com.example.carenav.repository.database.auth.PendingRegistrationEntity;
import com.example.carenav.repository.database.auth.PendingRegistrationRepository;
import com.example.carenav.repository.database.auth.RefreshTokenEntity;
import com.example.carenav.repository.database.auth.RefreshTokenRepository;
import com.example.carenav.repository.database.patients.PatientsEntity;
import com.example.carenav.repository.database.patients.PatientsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/** Chỉ đọc dữ liệu. email/phone truyền vào đã được chuẩn hóa; null = không cung cấp. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AuthQueryService {

    private final PatientsRepository patientsRepo;
    private final PendingRegistrationRepository pendingRepo;
    private final RefreshTokenRepository refreshRepo;

    public boolean existsPatientByEmailOrPhone(String email, String phone) {
        return (email != null && patientsRepo.existsByEmail(email))
                || (phone != null && patientsRepo.existsByPhone(phone));
    }

    /** identifier đã chuẩn hóa: có '@' → email, ngược lại → số điện thoại */
    public Optional<PatientsEntity> findPatientByIdentifier(String identifier) {
        return identifier.contains("@")
                ? patientsRepo.findByEmail(identifier)
                : patientsRepo.findByPhone(identifier);
    }

    public Optional<PatientsEntity> findPatientById(Long patientId) {
        return patientsRepo.findById(patientId);
    }

    /** Mọi đăng ký tạm trùng email HOẶC phone (bỏ qua giá trị null) */
    public List<PendingRegistrationEntity> findPendingByEmailOrPhone(String email, String phone) {
        Map<UUID, PendingRegistrationEntity> result = new LinkedHashMap<>();
        if (email != null) pendingRepo.findByEmail(email).forEach(p -> result.put(p.getId(), p));
        if (phone != null) pendingRepo.findByPhone(phone).forEach(p -> result.put(p.getId(), p));
        return List.copyOf(result.values());
    }

    /** Dùng cho /verify và /resend-otp: nếu gửi cả email và phone thì cả hai phải cùng khớp một bản ghi */
    public Optional<PendingRegistrationEntity> findPendingByContact(String email, String phone) {
        return findPendingByEmailOrPhone(email, phone).stream()
                .filter(p -> email == null || email.equals(p.getEmail()))
                .filter(p -> phone == null || phone.equals(p.getPhone()))
                .max(Comparator.comparing(PendingRegistrationEntity::getCreatedAt));
    }

    public Optional<RefreshTokenEntity> findRefreshTokenByHash(String tokenHash) {
        return refreshRepo.findByTokenHash(tokenHash);
    }
}
