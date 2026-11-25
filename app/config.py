from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "HotelBooking API"

    database_url: str

    sql_echo: bool = False

    # С каких адресов браузеру разрешено обращаться к API (адрес frontend)
    cors_origins: list[str] = ["http://localhost:5173"]

    db_pool_size: int = 10
    db_max_overflow: int = 20
    db_pool_timeout: int = 30
    db_pool_recycle: int = 1800


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
