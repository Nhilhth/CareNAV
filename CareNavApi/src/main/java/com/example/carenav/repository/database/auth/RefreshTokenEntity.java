package com.example.carenav.repository.database.auth;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "refresh_tokens", indexes = {
        @Index(name = "refresh_tokens_family_idx", columnList = "family_id"),
        @Index(name = "refresh_tokens_patient_idx", columnList = "patient_id"),
        @Index(name = "refresh_tokens_expires_idx", columnList = "expires_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RefreshTokenEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** SHA-256 (hex) của refresh token, DB không giữ token gốc */
    @Column(name = "token_hash", nullable = false, unique = true, length = 64)
    private String tokenHash;

    @Column(name = "patient_id", nullable = false)
    private Long patientId;

    /** mọi token sinh ra từ cùng một lần đăng nhập chia sẻ familyId (dùng cho reuse detection) */
    @Column(name = "family_id", nullable = false, length = 36)
    private String familyId;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}
