import logging
import smtplib
import ssl
import time
from datetime import datetime, timedelta, timezone
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr
from pathlib import Path

from jinja2 import Environment, FileSystemLoader

from app.config import settings

logger = logging.getLogger("mailer")

TEMPLATES_DIR = Path(__file__).resolve().parent / "templates"
jinja_env = Environment(loader=FileSystemLoader(str(TEMPLATES_DIR)), autoescape=True)

VN_TZ = timezone(timedelta(hours=7))
WEEKDAYS_VI = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"]

MAX_RETRIES = 3
RETRY_DELAY = 2  # giây, tăng dần theo số lần thử


# ---------------------------------------------------------------------------
# Tiện ích
# ---------------------------------------------------------------------------

def parse_iso_datetime(value: str) -> datetime:
    """Parse ISO 8601. Chuỗi không có múi giờ được coi là UTC. Lỗi thì raise ValueError."""
    dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def format_vn_datetime(value: str) -> str:
    """'2026-12-05T02:30:00Z' -> '09:30 05/12/2026 (GMT+7)'. Không parse được thì giữ nguyên."""
    try:
        dt = parse_iso_datetime(value).astimezone(VN_TZ)
    except (ValueError, AttributeError):
        return value
    return dt.strftime("%H:%M %d/%m/%Y") + " (GMT+7)"


def _redact(text: str, *secrets: str | None) -> str:
    """Xóa email, tên, link... khỏi thông báo lỗi trước khi log."""
    for s in secrets:
        if s:
            text = text.replace(s, "[REDACTED]")
    return text


def _base_context() -> dict:
    return {
        "app_name": settings.APP_NAME,
        "brand_logo_url": settings.BRAND_LOGO_URL,
        "platform_url": settings.PLATFORM_URL,
        "support_email": settings.SUPPORT_EMAIL,
    }


# ---------------------------------------------------------------------------
# Gửi 1 email (chạy đồng bộ, FastAPI tự đưa vào threadpool khi chạy BackgroundTasks)
# ---------------------------------------------------------------------------

def _send_single_email_sync(
    to_email: str,
    subject: str,
    template_name: str,
    context_data: dict,
    plain_fallback: str,
) -> None:
    template = jinja_env.get_template(template_name)
    html_content = template.render(**{**_base_context(), **context_data})

    from_address = settings.SMTP_FROM_EMAIL.strip()
    message = MIMEMultipart("alternative")
    message["From"] = formataddr((settings.SMTP_FROM_NAME, from_address))
    message["To"] = to_email
    message["Subject"] = subject
    message.attach(MIMEText(plain_fallback, "plain", "utf-8"))
    message.attach(MIMEText(html_content, "html", "utf-8"))

    # App password của Gmail hay bị copy kèm dấu cách
    smtp_password = settings.SMTP_PASSWORD.replace(" ", "").strip()
    context = ssl.create_default_context()
    host, port = settings.SMTP_HOST, int(settings.SMTP_PORT)

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            if port == 465:
                server = smtplib.SMTP_SSL(host, port, context=context, timeout=15)
            else:
                server = smtplib.SMTP(host, port, timeout=15)
                server.starttls(context=context)

            with server:
                server.login(settings.SMTP_USER, smtp_password)
                server.send_message(message, from_addr=from_address, to_addrs=[to_email])

            logger.info(f"Gui email thanh cong (template={template_name})")
            return
        except smtplib.SMTPAuthenticationError:
            # Sai user/password: thử lại cũng vô ích
            logger.error(f"Dang nhap SMTP that bai, kiem tra SMTP_USER/SMTP_PASSWORD (template={template_name})")
            raise
        except (smtplib.SMTPException, TimeoutError, OSError) as e:
            err_msg = _redact(str(e), to_email)
            logger.warning(f"[Lan {attempt}/{MAX_RETRIES}] Gui email that bai (template={template_name}): {err_msg}")
            if attempt == MAX_RETRIES:
                raise
            time.sleep(RETRY_DELAY * attempt)


# ---------------------------------------------------------------------------
# 1. Nhắc lịch khám (backend gọi khoảng 24h trước giờ khám)
# ---------------------------------------------------------------------------

def send_appointment_reminder(
    patient_email: str,
    patient_name: str,
    appointment_time: str,
    facility_name: str,
    facility_address: str | None = None,
    doctor_name: str | None = None,
    specialty: str | None = None,
    note: str | None = None,
    link: str | None = None,
) -> None:
    try:
        dt = parse_iso_datetime(appointment_time).astimezone(VN_TZ)
        time_str = dt.strftime("%H:%M")
        date_str = f"{WEEKDAYS_VI[dt.weekday()]}, {dt.strftime('%d/%m/%Y')}"
        detail_url = link or f"{settings.PLATFORM_URL}/appointments"

        plain_lines = [
            f"Chào {patient_name},",
            f"{settings.APP_NAME} nhắc bạn có lịch khám lúc {time_str} {date_str} (GMT+7).",
            f"Cơ sở khám: {facility_name}" + (f" - {facility_address}" if facility_address else ""),
        ]
        if doctor_name:
            plain_lines.append(f"Bác sĩ: {doctor_name}")
        if specialty:
            plain_lines.append(f"Chuyên khoa: {specialty}")
        if note:
            plain_lines.append(f"Ghi chú: {note}")
        plain_lines.append(f"Xem chi tiết lịch hẹn: {detail_url}")

        _send_single_email_sync(
            to_email=patient_email,
            subject=f"[{settings.APP_NAME}] Nhắc lịch khám lúc {time_str} ngày {dt.strftime('%d/%m/%Y')}",
            template_name="appointment_reminder.html",
            context_data={
                "name": patient_name,
                "appointment_time": time_str,
                "appointment_date": date_str,
                "facility_name": facility_name,
                "facility_address": facility_address,
                "doctor_name": doctor_name,
                "specialty": specialty,
                "note": note,
                "detail_url": detail_url,
            },
            plain_fallback="\n".join(plain_lines),
        )
    except Exception as e:
        err_msg = _redact(str(e), patient_email, patient_name, link)
        logger.error(f"Loi gui mail nhac lich kham: {type(e).__name__}: {err_msg}")


# ---------------------------------------------------------------------------
# 2. Quên mật khẩu
# ---------------------------------------------------------------------------

def send_password_reset(
    user_email: str,
    link: str,
    expires_at: str,
    user_name: str | None = None,
) -> None:
    try:
        expires_str = format_vn_datetime(expires_at)
        greeting = f"Chào {user_name}," if user_name else "Xin chào,"

        _send_single_email_sync(
            to_email=user_email,
            subject=f"[{settings.APP_NAME}] Đặt lại mật khẩu",
            template_name="password_reset.html",
            context_data={
                "name": user_name,
                "reset_url": link,
                "expires_at": expires_str,
            },
            plain_fallback=(
                f"{greeting}\n"
                f"Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản {settings.APP_NAME} của bạn.\n"
                f"Mở đường dẫn sau để đặt mật khẩu mới (hiệu lực đến {expires_str}): {link}\n"
                f"Nếu bạn không yêu cầu, hãy bỏ qua email này. Mật khẩu hiện tại vẫn giữ nguyên."
            ),
        )
    except Exception as e:
        err_msg = _redact(str(e), user_email, user_name, link)
        logger.error(f"Loi gui mail dat lai mat khau: {type(e).__name__}: {err_msg}")
