import hmac
import logging
from datetime import datetime, timezone

from fastapi import BackgroundTasks, Depends, FastAPI, Header, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.config import settings
from app.mailer import parse_iso_datetime, send_appointment_reminder, send_password_reset

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
logger = logging.getLogger("notification_service")

app = FastAPI(title="CareNAV Notification Service")


# ---------------------------------------------------------------------------
# Xử lý lỗi (không log giá trị input để tránh lộ email / tên / token)
# ---------------------------------------------------------------------------

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    sanitized_errors = [
        {"loc": err.get("loc"), "type": err.get("type"), "msg": err.get("msg")}
        for err in exc.errors()
    ]
    logger.error("Validation error 422 on %s %s: %s", request.method, request.url.path, sanitized_errors)
    return JSONResponse(status_code=422, content={"detail": sanitized_errors})


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    logger.warning("HTTP %s on %s %s: %s", exc.status_code, request.method, request.url.path, exc.detail)
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s: %s", request.method, request.url.path, type(exc).__name__)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


# ---------------------------------------------------------------------------
# Xác thực nội bộ (tùy chọn): bật khi đặt NOTI_API_KEY
# ---------------------------------------------------------------------------

def verify_internal_token(x_internal_token: str | None = Header(default=None)):
    if not settings.NOTI_API_KEY:
        return
    if not x_internal_token or not hmac.compare_digest(x_internal_token, settings.NOTI_API_KEY):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid internal token")


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

def _check_iso(value: str) -> str:
    try:
        parse_iso_datetime(value)
    except ValueError:
        raise ValueError("phai la datetime ISO 8601, vd 2026-12-05T02:30:00+00:00")
    return value


class AppointmentReminderRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    patient_email: EmailStr
    patient_name: str = Field(min_length=1)
    appointment_time: str          # ISO 8601, có múi giờ (không có = UTC)
    facility_name: str = Field(min_length=1)
    facility_address: str | None = None
    doctor_name: str | None = None
    specialty: str | None = None
    note: str | None = None
    link: str | None = None        # link xem chi tiết lịch hẹn trên web

    @field_validator("appointment_time")
    @classmethod
    def _valid_time(cls, v: str) -> str:
        _check_iso(v)
        if parse_iso_datetime(v) <= datetime.now(timezone.utc):
            raise ValueError("lich kham da qua, khong gui nhac")
        return v


class PasswordResetRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    user_email: EmailStr
    user_name: str | None = None
    link: str = Field(min_length=1)  # chứa token một lần, không log
    expires_at: str                  # ISO 8601

    @field_validator("expires_at")
    @classmethod
    def _valid_expiry(cls, v: str) -> str:
        return _check_iso(v)


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post(
    "/api/v1/notify/appointment-reminder",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(verify_internal_token)],
)
async def notify_appointment_reminder(payload: AppointmentReminderRequest, background_tasks: BackgroundTasks):
    """Gửi mail nhắc lịch khám. Backend tự lên lịch gọi endpoint này khoảng 24h trước giờ khám."""
    background_tasks.add_task(
        send_appointment_reminder,
        payload.patient_email,
        payload.patient_name,
        payload.appointment_time,
        payload.facility_name,
        payload.facility_address,
        payload.doctor_name,
        payload.specialty,
        payload.note,
        payload.link,
    )
    return {"status": "queued", "action": "appointment_reminder"}


@app.post(
    "/api/v1/notify/password-reset",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(verify_internal_token)],
)
async def notify_password_reset(payload: PasswordResetRequest, background_tasks: BackgroundTasks):
    """Gửi mail chứa link đặt lại mật khẩu."""
    background_tasks.add_task(
        send_password_reset,
        payload.user_email,
        payload.link,
        payload.expires_at,
        payload.user_name,
    )
    return {"status": "queued", "action": "password_reset"}
