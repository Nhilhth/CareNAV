package com.example.carenav.controller.api.auth;

import com.example.carenav.controller.api.auth.AuthDto.*;
import com.example.carenav.service.auth.AuthUseCaseService;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AuthController implements AuthApi{

    AuthUseCaseService authUseCaseService;

    @PostMapping("/register")
    public ResponseEntity<RegisterResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.ok(authUseCaseService.register(request));
    }

    @PostMapping("/verify")
    public ResponseEntity<PatientResponse> verify(@Valid @RequestBody VerifyRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authUseCaseService.verify(request));
    }

    @PostMapping("/resend-otp")
    public ResponseEntity<RegisterResponse> resendOtp(@Valid @RequestBody ResendOtpRequest request) {
        return ResponseEntity.ok(authUseCaseService.resendOtp(request));
    }

    @PostMapping("/login")
    public ResponseEntity<TokenResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authUseCaseService.login(request));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@Valid @RequestBody LogoutRequest request) {
        authUseCaseService.logout(request);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/refresh")
    public ResponseEntity<TokenResponse> refresh(@Valid @RequestBody RefreshRequest request) {
        return ResponseEntity.ok(authUseCaseService.refresh(request));
    }
}
