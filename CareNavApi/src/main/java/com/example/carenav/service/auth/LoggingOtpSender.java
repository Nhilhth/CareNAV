package com.example.carenav.service.auth;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** CHỈ DÙNG DEV: in OTP ra log. Production: viết implementation gọi SMTP / SMS gateway. */
@Slf4j
@Component
@Profile("!prod")
public class LoggingOtpSender implements OtpSender {
    @Override
    public void sendOtp(Channel channel, String destination, String otp) {
        log.warn("[DEV] OTP qua {} tới {}: {}", channel, destination, otp);
    }
}
