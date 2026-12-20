package com.example.carenav.repository.database.auth;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PendingRegistrationRepository extends JpaRepository<PendingRegistrationEntity, UUID> {

    List<PendingRegistrationEntity> findByEmail(String email);

    List<PendingRegistrationEntity> findByPhone(String phone);

    /** khóa dòng để đếm lần nhập OTP / resend một cách tuần tự, chặn brute-force song song */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PendingRegistrationEntity p where p.id = :id")
    Optional<PendingRegistrationEntity> findByIdForUpdate(@Param("id") UUID id);

    @Modifying
    @Query("delete from PendingRegistrationEntity p where p.expiresAt < :now")
    int deleteExpired(@Param("now") Instant now);
}
