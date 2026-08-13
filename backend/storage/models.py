from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def ensure_utc(dt: datetime | str | None) -> datetime | None:
    if dt is None:
        return None
    if isinstance(dt, str):
        dt = datetime.fromisoformat(dt.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def dt_iso(dt: datetime) -> str:
    return ensure_utc(dt).isoformat()


@dataclass
class User:
    id: int
    uuid: str
    role: str
    name: str
    email: str
    password_hash: str
    created_at: datetime
    student_profile: Optional["StudentProfile"] = None
    teacher_profile: Optional["TeacherProfile"] = None


@dataclass
class StudentProfile:
    id: int
    user_id: int
    enrollment_number: str
    roll_number: str
    class_name: str
    division: str
    branch: str
    semester: str
    academic_year: str
    personal_email: str
    college_email: str
    phone_number: str
    home_location: str
    device_id: Optional[str]
    created_at: datetime
    updated_at: datetime
    user: Optional[User] = None


@dataclass
class TeacherProfile:
    id: int
    user_id: int
    faculty_id: str
    phone_number: str
    created_at: datetime
    updated_at: datetime
    user: Optional[User] = None


@dataclass
class AttendanceSession:
    id: int
    session_uuid: str
    teacher_id: int
    subject_name: str
    teacher_name: str
    class_name: str
    division: str
    branch: str
    semester: str
    started_at: datetime
    expires_at: datetime
    status: str
    ble_identifier: str
    created_at: datetime


@dataclass
class AttendanceRecord:
    id: int
    session_id: int
    student_id: int
    marked_at: datetime
    roll_number: str
    enrollment_number: str
    student_name: str
    class_name: str
    division: str
    phone_number: str
    session: Optional[AttendanceSession] = None
    student: Optional[User] = None
