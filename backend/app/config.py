from pydantic_settings import BaseSettings
from functools import lru_cache
import os


class Settings(BaseSettings):
    app_name: str = "CareerIQ"
    secret_key: str = os.getenv("SECRET_KEY", "change-this-in-production-careeriq-secret-2026")
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./careeriq.db")
    upload_dir: str = os.getenv("UPLOAD_DIR", os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads"))
    max_upload_mb: int = 8

    class Config:
        env_file = ".env"


@lru_cache
def get_settings() -> Settings:
    return Settings()
