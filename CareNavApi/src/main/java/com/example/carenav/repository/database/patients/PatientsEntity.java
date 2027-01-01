package com.example.carenav.repository.database.patients;

import com.example.carenav.common.audit.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "patients", schema = "carenav", indexes = {
        @Index(name = "patients_phone_idx", columnList = "phone")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PatientsEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "patient_id")
    private Long patientId;

    @Column(name = "full_name", nullable = false, columnDefinition = "TEXT")
    private String fullName;

    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    @Column(name = "gender", columnDefinition = "TEXT")
    private String gender;

    @Column(name = "phone", unique = true, columnDefinition = "TEXT")
    private String phone;

    // THAY ĐỔI: unique (xem V1__auth_tables.sql) để DB chặn trùng email khi 2 request đăng ký song song
    @Column(name = "email", unique = true, columnDefinition = "TEXT")
    private String email;

    @Column(name = "citizen_id", unique = true, columnDefinition = "TEXT")
    private String citizenId;

    @Column(name = "address", columnDefinition = "TEXT")
    private String address;

    @Column(name = "insurance_number", unique = true, columnDefinition = "TEXT")
    private String insuranceNumber;

    // ======== Thông tin xác thực (các cột này đã có trong carenav_schema.sql) ========

    /** null = bệnh nhân do nhân viên tạo, chưa có tài khoản đăng nhập */
    @Column(name = "password_hash", columnDefinition = "TEXT")
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(name = "account_status", length = 20)
    private AccountStatus accountStatus;

    @Column(name = "failed_login_attempts", nullable = false,
            columnDefinition = "INTEGER NOT NULL DEFAULT 0")
    private int failedLoginAttempts;

    /** khóa tạm thời do nhập sai mật khẩu nhiều lần */
    @Column(name = "locked_until")
    private Instant lockedUntil;

    /** thời điểm xác minh OTP thành công cho từng kênh (null = chưa xác minh) - cột MỚI */
    @Column(name = "email_verified_at")
    private Instant emailVerifiedAt;

    @Column(name = "phone_verified_at")
    private Instant phoneVerifiedAt;

    @Column(name = "terms_version", length = 50)
    private String termsVersion;

    @Column(name = "terms_accepted_at")
    private Instant termsAcceptedAt;
}
