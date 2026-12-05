import logging

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)


def fetch_secret_from_gcp(secret_path: str) -> str:
    """Đọc secret từ Google Cloud Secret Manager về RAM. Lỗi thì trả chuỗi rỗng."""
    try:
        from google.cloud import secretmanager

        client = secretmanager.SecretManagerServiceClient()

        # Nếu chưa có version thì dùng bản mới nhất
        if "/versions/" not in secret_path:
            secret_path = f"{secret_path}/versions/latest"

        response = client.access_secret_version(request={"name": secret_path})
        secret_value = response.payload.data.decode("UTF-8").strip()
        logger.info("Lay secret tu GCP Secret Manager thanh cong.")
        return secret_value
    except Exception as e:
        logger.warning(f"Khong the doc GCP Secret Manager: {type(e).__name__}: {e}")
        return ""


class Settings(BaseSettings):
    # ---- Thương hiệu ----
    APP_NAME: str = Field(default="CareNAV")

    # Base URL của web CareNAV (Next.js), dùng làm link mặc định trong mail
    PLATFORM_URL: str = Field(
        default="http://localhost:3000",
        validation_alias=AliasChoices("PLATFORM_URL", "PLATFORM__URL"),
    )
    # Để trống = mail hiển thị chữ "CareNAV" thay cho logo ảnh
    BRAND_LOGO_URL: str = Field(
        default="",
        validation_alias=AliasChoices("BRAND_LOGO_URL", "BRAND__LOGO_URL"),
    )
    SUPPORT_EMAIL: str = Field(
        default="",
        validation_alias=AliasChoices("SUPPORT_EMAIL", "SUPPORT__EMAIL"),
    )

    # ---- SMTP ----
    SMTP_HOST: str = Field(
        default="smtp.gmail.com",
        validation_alias=AliasChoices("SMTP__HOST", "SMTP_HOST"),
    )
    SMTP_PORT: int = Field(
        default=465,
        validation_alias=AliasChoices("SMTP__PORT", "SMTP_PORT"),
    )
    SMTP_USER: str = Field(
        default="",
        validation_alias=AliasChoices(
            "SMTP__USERNAME", "SMTP_USERNAME", "SMTP__USER", "SMTP_USER"
        ),
    )
    SMTP_PASSWORD: str = Field(
        default="",
        validation_alias=AliasChoices("SMTP__PASSWORD", "SMTP_PASSWORD"),
    )
    # VD: projects/<PROJECT_NUMBER>/secrets/carenav-smtp-password
    # Chỉ dùng khi SMTP_PASSWORD trống
    SMTP_SECRET_RESOURCE_NAME: str = Field(
        default="",
        validation_alias=AliasChoices(
            "SMTP_SECRET_RESOURCE_NAME", "SMTP__SECRET__NAME"
        ),
    )
    SMTP_FROM_NAME: str = Field(
        default="CareNAV",
        validation_alias=AliasChoices("SMTP__FROM_NAME", "SMTP_FROM_NAME"),
    )
    # Để trống = dùng SMTP_USER (Gmail chỉ cho gửi từ chính tài khoản hoặc alias đã xác minh)
    SMTP_FROM_EMAIL: str = Field(
        default="",
        validation_alias=AliasChoices(
            "SMTP__FROM", "SMTP_FROM", "SMTP__FROM_EMAIL", "SMTP_FROM_EMAIL"
        ),
    )

    # ---- Bảo vệ endpoint ----
    # Nếu đặt, backend phải gửi header X-Internal-Token với đúng giá trị này.
    # Để trống = không kiểm tra (chỉ nên dùng khi service chạy nội bộ).
    NOTI_API_KEY: str = Field(
        default="",
        validation_alias=AliasChoices("NOTI_API_KEY", "NOTI__API_KEY"),
    )

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    def model_post_init(self, __context):
        self.PLATFORM_URL = self.PLATFORM_URL.rstrip("/")

        if not self.SMTP_FROM_EMAIL:
            self.SMTP_FROM_EMAIL = self.SMTP_USER

        # Chưa có password trong env thì thử lấy từ GCP Secret Manager
        if not self.SMTP_PASSWORD and self.SMTP_SECRET_RESOURCE_NAME:
            fetched = fetch_secret_from_gcp(self.SMTP_SECRET_RESOURCE_NAME)
            if fetched:
                self.SMTP_PASSWORD = fetched

        if not self.SMTP_USER or not self.SMTP_PASSWORD:
            logger.warning("Thieu SMTP_USER hoac SMTP_PASSWORD: service se khong gui duoc mail.")


settings = Settings()
