import os
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-change-me")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-jwt-secret-change-me")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=24)
    JWT_TOKEN_LOCATION = ["headers"]
    JWT_HEADER_NAME = "Authorization"
    JWT_HEADER_TYPE = "Bearer"
    JWT_IDENTITY_CLAIM = "identity"

    DATA_DIR = os.getenv("DATA_DIR", os.path.join(os.path.dirname(__file__), "data"))

    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "*")
    SESSION_DURATION_MINUTES = int(os.getenv("SESSION_DURATION_MINUTES", "5"))
    DEVICE_RESET_SECRET = os.getenv("DEVICE_RESET_SECRET", "internal-reset-secret")

    BLE_SERVICE_UUID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890"


class TestConfig(Config):
    TESTING = True
    DATA_DIR = os.path.join(os.path.dirname(__file__), "test_data")
    SECRET_KEY = "test-secret"
    JWT_SECRET_KEY = "test-jwt-secret"
    DEVICE_RESET_SECRET = "test-reset-secret"
    SESSION_DURATION_MINUTES = 5
    RATELIMIT_ENABLED = False
