# CareNAV notification service: handoff

Hợp đồng giữa backend CareNAV và notification service: backend gửi gì, service trả gì.

## 1. Cách gọi

| Mục | Giá trị |
|---|---|
| Base URL | `NOTI_BASE_URL` phía backend (local: `http://127.0.0.1:8080`) |
| Method | `POST` |
| Body | JSON (`Content-Type: application/json`) |
| Auth | Header `X-Internal-Token: <NOTI_API_KEY>`. Chỉ bắt buộc khi service đặt `NOTI_API_KEY`; sai hoặc thiếu thì trả 401. |
| Response | `202` = đã nhận và đưa vào hàng đợi gửi. Backend chỉ cần xem status code. |
| Lỗi | `401` sai token, `422` payload sai (thiếu field, email sai, ngày giờ sai hoặc lịch khám đã qua), `5xx` lỗi service. |

Mail được gửi nền sau khi trả 202, nên 202 nghĩa là "đã nhận", chưa chắc đã tới hộp thư. Service tự thử lại tối đa 3 lần khi lỗi mạng/SMTP.

Datetime luôn là ISO 8601 có múi giờ (khuyến nghị UTC, vd `2026-12-05T02:30:00+00:00`). Chuỗi không có múi giờ được coi là UTC. Trong mail, giờ được hiển thị theo GMT+7.

## 2. Endpoints

### 2.1 `POST /api/v1/notify/appointment-reminder`

Nhắc bệnh nhân về lịch khám sắp tới.

```json
{
  "patient_email": "an@example.com",
  "patient_name": "Nguyễn Văn An",
  "appointment_time": "2026-12-05T02:30:00+00:00",
  "facility_name": "Bệnh viện Đại học Y Dược TP.HCM",
  "facility_address": "215 Hồng Bàng, Quận 5, TP.HCM",
  "doctor_name": "BS. Trần Thị Bình",
  "specialty": "Tim mạch",
  "note": "Nhịn ăn sáng để xét nghiệm máu",
  "link": "https://carenav.vn/appointments/123"
}
```

| Field | Bắt buộc | Ý nghĩa |
|---|---|---|
| patient_email | có | Email bệnh nhân |
| patient_name | có | Tên hiển thị |
| appointment_time | có | Giờ khám, ISO 8601. Phải ở tương lai, nếu đã qua thì trả 422. |
| facility_name | có | Bệnh viện / phòng khám |
| facility_address | không | Địa chỉ cơ sở |
| doctor_name | không | Bác sĩ |
| specialty | không | Chuyên khoa |
| note | không | Ghi chú riêng cho lịch này |
| link | không | Link xem lịch hẹn trên web. Không gửi thì dùng `PLATFORM_URL/appointments`. |

**Ai lo chuyện "trước 24h"?** Backend. Service này không có scheduler hay DB, chỉ gửi khi được gọi. Cách gợi ý:

1. Thêm cột `reminder_sent_at` (nullable) vào bảng lịch hẹn.
2. Chạy job định kỳ mỗi 15 phút (Cloud Scheduler, APScheduler hoặc cron).
3. Mỗi lần chạy, lấy các lịch có `appointment_time` trong khoảng `now + 23h45m` đến `now + 24h`, trạng thái còn hiệu lực (chưa hủy) và `reminder_sent_at IS NULL`.
4. Gọi endpoint này. Nhận 202 thì set `reminder_sent_at = now()` để không gửi trùng.

Lịch đặt trong vòng 24h trước giờ khám sẽ không rơi vào khung trên. Nếu muốn vẫn nhắc, có thể gọi ngay lúc đặt lịch.

### 2.2 `POST /api/v1/notify/password-reset`

Gửi link đặt lại mật khẩu.

```json
{
  "user_email": "an@example.com",
  "user_name": "Nguyễn Văn An",
  "link": "https://carenav.vn/reset-password?token=T",
  "expires_at": "2026-12-03T15:30:00+00:00"
}
```

| Field | Bắt buộc | Ý nghĩa |
|---|---|---|
| user_email | có | Người nhận |
| user_name | không | Không gửi thì mail chào "Xin chào," |
| link | có | Link đặt lại, chứa token một lần. Service không log link này. |
| expires_at | có | Thời điểm token hết hạn, ISO 8601 |

Backend nên trả cùng một thông báo cho người dùng dù email có tồn tại hay không, để tránh lộ email nào đã đăng ký. Chỉ gọi endpoint này khi email có thật trong DB.

### 2.3 `GET /health`

Trả `{"status": "ok"}`. Dùng cho Docker HEALTHCHECK hoặc Cloud Run.

## 3. Quy tắc

- Field lạ bị bỏ qua, backend có thể thêm field sau mà không làm hỏng service.
- Service không log email, tên hay `link`. Lỗi được che thành `[REDACTED]` trước khi log.
- Sai thông tin đăng nhập SMTP thì không thử lại, chỉ log lỗi để sửa config.

## 4. Cấu hình (env)

Xem `.env.example`. Tối thiểu cần `SMTP_USER` và mật khẩu: điền `SMTP_PASSWORD` khi chạy local, hoặc `SMTP_SECRET_RESOURCE_NAME` khi chạy Cloud Run có quyền `Secret Manager Secret Accessor`.

## 5. Test nhanh bằng curl

```bash
BASE=http://127.0.0.1:8080
# Thêm -H "X-Internal-Token: $NOTI_API_KEY" nếu đã bật key

curl -i -X POST $BASE/api/v1/notify/appointment-reminder -H 'Content-Type: application/json' \
  -d '{"patient_email":"an@example.com","patient_name":"An","appointment_time":"2027-01-10T02:30:00+00:00","facility_name":"BV Đại học Y Dược","doctor_name":"BS. Bình","specialty":"Tim mạch"}'

curl -i -X POST $BASE/api/v1/notify/password-reset -H 'Content-Type: application/json' \
  -d '{"user_email":"an@example.com","user_name":"An","link":"http://localhost:3000/reset-password?token=T","expires_at":"2027-01-10T02:30:00+00:00"}'
```

Cả hai trả `202`.

## 6. Chạy local

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # rồi điền SMTP_USER, SMTP_PASSWORD
uvicorn app.main:app --reload --port 8080
```
