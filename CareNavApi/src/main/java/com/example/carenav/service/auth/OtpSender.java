package com.example.carenav.service.auth;

/** Cổng gửi OTP. Ném RuntimeException nếu gửi thất bại. */
public interface OtpSender {

    enum Channel { EMAIL, SMS }

    void sendOtp(Channel channel, String destination, String otp);
}
