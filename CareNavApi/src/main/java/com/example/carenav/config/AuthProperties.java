package com.example.carenav.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.time.Duration;

@Data
@Component
@ConfigurationProperties(prefix = "app.auth")
public class AuthProperties {
    /** >= 32 ký tự, lấy từ biến môi trường, KHÔNG commit vào git */
    private String jwtSecret;
    /** pepper dùng để HMAC OTP, lấy từ biến môi trường */
    private String otpSecret;

    private Duration accessTokenTtl = Duration.ofMinutes(15);
    private Duration refreshTokenTtl = Duration.ofDays(30);

    private Duration otpTtl = Duration.ofMinutes(5);
    private Duration pendingTtl = Duration.ofMinutes(30);
    private Duration resendCooldown = Duration.ofSeconds(60);
    private int otpMaxAttempts = 5;
    private int otpMaxResends = 5;

    private int loginMaxFailures = 5;
    private Duration loginLockDuration = Duration.ofMinutes(15);

    private String currentTermsVersion = "2026-01";
}
