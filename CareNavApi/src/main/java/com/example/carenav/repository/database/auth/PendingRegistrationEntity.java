package com.example.carenav.repository.database.auth;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Đăng ký tạm, chờ xác minh OTP. OTP được lưu dạng HMAC, không lưu plaintext. */
@Entity
@Table(name = "pending_registrations", indexes = {
        @Index(name = "pending_reg_email_idx", columnList = "email"),
        @Index(name = "pending_reg_phone_idx", columnList = "phone"),
        @Index(name = "pending_reg_expires_idx", columnList = "expires_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PendingRegistrationEntity {

    /** gán thủ công (UUID.randomUUID()) vì OTP hash phụ thuộc vào id */
    @Id
    @Column(name = "registration_id")
    private UUID id;

    @Column(name = "full_name", nullable = false, columnDefinition = "TEXT")
    private String fullName;

    /** ít nhất một trong email / phone khác null */
    @Column(name = "email", columnDefinition = "TEXT")
    private String email;

    @Column(name = "phone", columnDefinition = "TEXT")
    private String phone;

    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    /** MALE | FEMALE | OTHER */
    @Column(name = "gender", length = 10)
    private String gender;

    @Column(name = "password_hash", nullable = false, columnDefinition = "TEXT")
    private String passwordHash;

    @Column(name = "terms_version", length = 50)
    private String termsVersion;

    @Column(name = "otp_hash", nullable = false, length = 64)
    private String otpHash;

    @Column(name = "otp_expires_at", nullable = false)
    private Instant otpExpiresAt;

    /** số lần đã thử nhập OTP (đếm trước khi so sánh) */
    @Column(name = "otp_attempts", nullable = false)
    private int otpAttempts;

    @Column(name = "resend_count", nullable = false)
    private int resendCount;

    @Column(name = "last_sent_at", nullable = false)
    private Instant lastSentAt;

    /** thời hạn của cả phiên đăng ký tạm */
    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}
