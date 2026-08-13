import secrets
import ulid
from functools import wraps
from werkzeug.security import generate_password_hash, check_password_hash
from flask_jwt_extended import (
    create_access_token,
    get_jwt_identity,
    verify_jwt_in_request,
)
from flask import jsonify

from storage import get_store
from storage.models import User


def generate_user_uuid(prefix: str) -> str:
    return f"{prefix}_{ulid.new().str.lower()}"


def hash_password(password: str) -> str:
    return generate_password_hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    return check_password_hash(password_hash, password)


def create_token(user: User) -> str:
    return create_access_token(identity={"id": user.id, "uuid": user.uuid, "role": user.role})


def get_current_user() -> User | None:
    try:
        verify_jwt_in_request(optional=True)
        identity = get_jwt_identity()
        if not identity:
            return None
        return get_store().get_user_by_id(identity["id"])
    except Exception:
        return None


def require_role(*roles):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            identity = get_jwt_identity()
            if identity["role"] not in roles:
                return jsonify({"error": {"code": "FORBIDDEN", "message": "Access denied."}}), 403
            user = get_store().get_user_by_id(identity["id"], attach_profiles=True)
            if not user:
                return jsonify({"error": {"code": "UNAUTHORIZED", "message": "User not found."}}), 401
            return fn(user, *args, **kwargs)
        return wrapper
    return decorator


def generate_ble_identifier() -> str:
    return secrets.token_hex(8)
