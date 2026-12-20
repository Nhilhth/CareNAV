package com.example.carenav.controller.api.auth;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.databind.PropertyNamingStrategies;
import com.fasterxml.jackson.databind.annotation.JsonNaming;
import jakarta.validation.constraints.*;

import java.time.Instant;
import java.time.LocalDate;

/** Toàn bộ JSON dùng snake_case (full_name, access_token, ...) nhờ @JsonNaming trên từng record. */
public final class AuthDto {
    private AuthDto() {}

    public static boolean hasContact(String email, String phone) {
        return (email != null && !email.isBlank()) || (phone != null && !phone.isBlank());
    }

    private static final String PHONE_REGEX = "^((\\+84|0)\\d{9})?$";   // cho phép chuỗi rỗng, sẽ coi như không cung cấp
    private static final String CONTACT_MSG = "Cần cung cấp ít nhất email hoặc phone";

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record RegisterRequest(
            @NotBlank @Size(max = 150) String fullName,
            @Email @Size(max = 254) String email,
            @Pattern(regexp = PHONE_REGEX, message = "Số điện thoại không hợp lệ") String phone,
            @NotBlank @Size(min = 8, max = 72, message = "Mật khẩu từ 8 đến 72 ký tự")
            @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).+$", message = "Mật khẩu phải gồm chữ và số") String password,
            @Past(message = "Ngày sinh phải ở quá khứ") LocalDate dob,
            @Pattern(regexp = "^(MALE|FEMALE|OTHER)$", message = "gender phải là MALE, FEMALE hoặc OTHER") String gender,
            /** tùy chọn: nếu gửi lên phải khớp phiên bản điều khoản hiện hành */
            String termsVersion) {

        @JsonIgnore
        @AssertTrue(message = CONTACT_MSG)
        public boolean isContactProvided() { return hasContact(email, phone); }
    }

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record RegisterResponse(String verifyChannel, long otpExpiresInSeconds, long resendAfterSeconds) {}

    /** POST /auth/verify */
    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record VerifyRequest(
            @Email String email,
            @Pattern(regexp = PHONE_REGEX, message = "Số điện thoại không hợp lệ") String phone,
            @NotBlank @Pattern(regexp = "^\\d{6}$", message = "OTP gồm 6 chữ số") String otp) {

        @JsonIgnore
        @AssertTrue(message = CONTACT_MSG)
        public boolean isContactProvided() { return hasContact(email, phone); }
    }

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record ResendOtpRequest(
            @Email String email,
            @Pattern(regexp = PHONE_REGEX, message = "Số điện thoại không hợp lệ") String phone) {

        @JsonIgnore
        @AssertTrue(message = CONTACT_MSG)
        public boolean isContactProvided() { return hasContact(email, phone); }
    }

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record PatientResponse(Long patientId, String fullName, String email, String phone,
                                  LocalDate dob, String gender) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record LoginRequest(@NotBlank String identifier, @NotBlank String password) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record RefreshRequest(@NotBlank String refreshToken) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record LogoutRequest(@NotBlank String refreshToken) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record TokenResponse(String accessToken, String refreshToken, String tokenType, long expiresIn) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record ErrorResponse(String code, String message, Instant timestamp) {}
}
