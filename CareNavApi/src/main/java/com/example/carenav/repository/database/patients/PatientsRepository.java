package com.example.carenav.repository.database.patients;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;

@Repository
public interface PatientsRepository extends JpaRepository<PatientsEntity,Long> {
    Optional<PatientsEntity> findByEmail(String email);

    Optional<PatientsEntity> findByPhone(String phone);

    // KHÔNG dùng existsByEmailOrPhone: Spring Data biến tham số null thành "IS NULL" → khớp nhầm mọi bệnh nhân thiếu email
    boolean existsByEmail(String email);

    boolean existsByPhone(String phone);

    // Cập nhật nguyên tử ở tầng DB để tránh race condition khi nhiều request đăng nhập sai song song
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update PatientsEntity p set p.failedLoginAttempts = p.failedLoginAttempts + 1 " +
            "where p.patientId = :id")
    int incrementFailedLogin(@Param("id") Long id);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update PatientsEntity p set p.lockedUntil = :until " +
            "where p.patientId = :id and p.failedLoginAttempts >= :max")
    int lockIfExceeded(@Param("id") Long id, @Param("max") int max, @Param("until") Instant until);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update PatientsEntity p set p.failedLoginAttempts = 0, p.lockedUntil = null " +
            "where p.patientId = :id")
    int resetLoginFailures(@Param("id") Long id);

    @Query("""
            SELECT p FROM PatientsEntity p
            WHERE (:accountStatus IS NULL OR p.accountStatus = :accountStatus)
              AND (CAST(:keyword AS string) IS NULL
                   OR LOWER(p.fullName) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR p.phone LIKE CONCAT('%', :keyword, '%')
                   OR LOWER(p.email) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR p.citizenId LIKE CONCAT('%', :keyword, '%'))
            """)
    Page<PatientsEntity> searchPatients(
            @Param("keyword") String keyword,
            @Param("accountStatus") AccountStatus accountStatus,
            Pageable pageable
    );

    boolean existsByCitizenIdAndPatientIdNot(String citizenId, Long patientId);

    boolean existsByInsuranceNumberAndPatientIdNot(String insuranceNumber, Long patientId);
}
