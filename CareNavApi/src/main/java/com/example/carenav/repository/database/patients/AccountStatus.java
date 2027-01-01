package com.example.carenav.repository.database.patients;

/**
 * Giá trị lưu trong cột patients.account_status (DB đang có DEFAULT 'ACTIVE').
 * Việc đã xác minh email/SĐT được thể hiện bằng email_verified_at / phone_verified_at, không bằng status.
 */
public enum AccountStatus {
    ACTIVE,     // đang hoạt động, đăng nhập được
    LOCKED,     // bị khóa bởi quản trị
    DISABLED    // vô hiệu hóa
}
