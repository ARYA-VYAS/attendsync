from __future__ import annotations

import csv
import os
import shutil
import threading
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from storage.models import (
    AttendanceRecord,
    AttendanceSession,
    StudentProfile,
    TeacherProfile,
    User,
    dt_iso,
    ensure_utc,
    utcnow,
)

_lock = threading.Lock()
_store: "DataStore | None" = None


class DuplicateError(Exception):
    pass


TABLES: dict[str, list[str]] = {
    "users": ["id", "uuid", "role", "name", "email", "password_hash", "created_at"],
    "student_profiles": [
        "id", "user_id", "enrollment_number", "roll_number", "class_name", "division",
        "branch", "semester", "academic_year", "personal_email", "college_email",
        "phone_number", "home_location", "device_id", "created_at", "updated_at",
    ],
    "teacher_profiles": ["id", "user_id", "faculty_id", "phone_number", "created_at", "updated_at"],
    "sessions": [
        "id", "session_uuid", "teacher_id", "subject_name", "teacher_name", "class_name",
        "division", "branch", "semester", "started_at", "expires_at", "status",
        "ble_identifier", "created_at",
    ],
    "attendance_records": [
        "id", "session_id", "student_id", "marked_at", "roll_number", "enrollment_number",
        "student_name", "class_name", "division", "phone_number",
    ],
}


class DataStore:
    def __init__(self, data_dir: str | Path):
        self.data_dir = Path(data_dir)
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self._ensure_files()

    def _path(self, name: str) -> Path:
        return self.data_dir / f"{name}.csv"

    def _ensure_files(self) -> None:
        for name, fields in TABLES.items():
            path = self._path(name)
            if not path.exists():
                with path.open("w", newline="", encoding="utf-8") as f:
                    csv.DictWriter(f, fieldnames=fields).writeheader()

    def reset(self) -> None:
        if self.data_dir.exists():
            shutil.rmtree(self.data_dir)
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self._ensure_files()

    def _read(self, name: str) -> list[dict[str, str]]:
        path = self._path(name)
        with path.open(newline="", encoding="utf-8") as f:
            return list(csv.DictReader(f))

    def _write(self, name: str, rows: list[dict[str, Any]]) -> None:
        fields = TABLES[name]
        path = self._path(name)
        with path.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=fields)
            writer.writeheader()
            for row in rows:
                writer.writerow({k: row.get(k, "") for k in fields})

    def _next_id(self, name: str) -> int:
        rows = self._read(name)
        if not rows:
            return 1
        return max(int(r["id"]) for r in rows) + 1

    # ── Users ─────────────────────────────────────────────────────

    def _row_to_user(self, row: dict[str, str], attach_profiles: bool = False) -> User:
        user = User(
            id=int(row["id"]),
            uuid=row["uuid"],
            role=row["role"],
            name=row["name"],
            email=row["email"],
            password_hash=row["password_hash"],
            created_at=ensure_utc(row["created_at"]),
        )
        if attach_profiles:
            if user.role == "student":
                user.student_profile = self.get_student_profile_by_user_id(user.id)
                if user.student_profile:
                    user.student_profile.user = user
            elif user.role == "teacher":
                user.teacher_profile = self.get_teacher_profile_by_user_id(user.id)
                if user.teacher_profile:
                    user.teacher_profile.user = user
        return user

    def create_user(self, uuid: str, role: str, name: str, email: str, password_hash: str) -> User:
        with _lock:
            rows = self._read("users")
            if any(r["email"] == email for r in rows):
                raise DuplicateError("email")
            row = {
                "id": str(self._next_id("users")),
                "uuid": uuid,
                "role": role,
                "name": name,
                "email": email,
                "password_hash": password_hash,
                "created_at": dt_iso(utcnow()),
            }
            rows.append(row)
            self._write("users", rows)
        return self._row_to_user(row)

    def get_user_by_id(self, user_id: int, attach_profiles: bool = False) -> User | None:
        for row in self._read("users"):
            if int(row["id"]) == user_id:
                return self._row_to_user(row, attach_profiles=attach_profiles)
        return None

    def get_user_by_email(self, email: str) -> User | None:
        for row in self._read("users"):
            if row["email"] == email:
                return self._row_to_user(row)
        return None

    def get_user_by_uuid(self, uuid: str, role: str | None = None) -> User | None:
        for row in self._read("users"):
            if row["uuid"] == uuid and (role is None or row["role"] == role):
                return self._row_to_user(row, attach_profiles=True)
        return None

    # ── Student profiles ──────────────────────────────────────────

    def _row_to_student(self, row: dict[str, str]) -> StudentProfile:
        return StudentProfile(
            id=int(row["id"]),
            user_id=int(row["user_id"]),
            enrollment_number=row["enrollment_number"],
            roll_number=row["roll_number"],
            class_name=row["class_name"],
            division=row["division"],
            branch=row["branch"],
            semester=row["semester"],
            academic_year=row["academic_year"],
            personal_email=row["personal_email"],
            college_email=row["college_email"],
            phone_number=row["phone_number"],
            home_location=row["home_location"],
            device_id=row["device_id"] or None,
            created_at=ensure_utc(row["created_at"]),
            updated_at=ensure_utc(row["updated_at"]),
        )

    def create_student_profile(self, user_id: int, **fields: str) -> StudentProfile:
        with _lock:
            rows = self._read("student_profiles")
            if any(r["enrollment_number"] == fields["enrollment_number"] for r in rows):
                raise DuplicateError("enrollment")
            if fields.get("device_id") and any(r["device_id"] == fields["device_id"] for r in rows):
                raise DuplicateError("device")
            now = dt_iso(utcnow())
            row = {
                "id": str(self._next_id("student_profiles")),
                "user_id": str(user_id),
                "created_at": now,
                "updated_at": now,
                **fields,
            }
            rows.append(row)
            self._write("student_profiles", rows)
        return self._row_to_student(row)

    def get_student_profile_by_user_id(self, user_id: int) -> StudentProfile | None:
        for row in self._read("student_profiles"):
            if int(row["user_id"]) == user_id:
                return self._row_to_student(row)
        return None

    def get_student_profile_by_enrollment(self, enrollment_number: str) -> StudentProfile | None:
        for row in self._read("student_profiles"):
            if row["enrollment_number"] == enrollment_number:
                return self._row_to_student(row)
        return None

    def get_student_profile_by_device_id(self, device_id: str) -> StudentProfile | None:
        for row in self._read("student_profiles"):
            if row["device_id"] == device_id:
                return self._row_to_student(row)
        return None

    def update_student_profile(self, user_id: int, updates: dict[str, str]) -> StudentProfile | None:
        with _lock:
            rows = self._read("student_profiles")
            found = None
            for row in rows:
                if int(row["user_id"]) == user_id:
                    for k, v in updates.items():
                        if k in row:
                            row[k] = v
                    row["updated_at"] = dt_iso(utcnow())
                    found = self._row_to_student(row)
                    break
            if found:
                self._write("student_profiles", rows)
            return found

    # ── Teacher profiles ──────────────────────────────────────────

    def _row_to_teacher(self, row: dict[str, str]) -> TeacherProfile:
        return TeacherProfile(
            id=int(row["id"]),
            user_id=int(row["user_id"]),
            faculty_id=row["faculty_id"],
            phone_number=row["phone_number"],
            created_at=ensure_utc(row["created_at"]),
            updated_at=ensure_utc(row["updated_at"]),
        )

    def create_teacher_profile(self, user_id: int, faculty_id: str, phone_number: str) -> TeacherProfile:
        with _lock:
            rows = self._read("teacher_profiles")
            if any(r["faculty_id"] == faculty_id for r in rows):
                raise DuplicateError("faculty")
            now = dt_iso(utcnow())
            row = {
                "id": str(self._next_id("teacher_profiles")),
                "user_id": str(user_id),
                "faculty_id": faculty_id,
                "phone_number": phone_number,
                "created_at": now,
                "updated_at": now,
            }
            rows.append(row)
            self._write("teacher_profiles", rows)
        return self._row_to_teacher(row)

    def get_teacher_profile_by_user_id(self, user_id: int) -> TeacherProfile | None:
        for row in self._read("teacher_profiles"):
            if int(row["user_id"]) == user_id:
                return self._row_to_teacher(row)
        return None

    def get_teacher_profile_by_faculty_id(self, faculty_id: str) -> TeacherProfile | None:
        for row in self._read("teacher_profiles"):
            if row["faculty_id"] == faculty_id:
                return self._row_to_teacher(row)
        return None

    # ── Sessions ──────────────────────────────────────────────────

    def _row_to_session(self, row: dict[str, str]) -> AttendanceSession:
        return AttendanceSession(
            id=int(row["id"]),
            session_uuid=row["session_uuid"],
            teacher_id=int(row["teacher_id"]),
            subject_name=row["subject_name"],
            teacher_name=row["teacher_name"],
            class_name=row["class_name"],
            division=row["division"],
            branch=row["branch"],
            semester=row["semester"],
            started_at=ensure_utc(row["started_at"]),
            expires_at=ensure_utc(row["expires_at"]),
            status=row["status"],
            ble_identifier=row["ble_identifier"],
            created_at=ensure_utc(row["created_at"]),
        )

    def expire_stale_sessions(self) -> None:
        with _lock:
            rows = self._read("sessions")
            now = utcnow()
            changed = False
            for row in rows:
                if row["status"] == "active" and ensure_utc(row["expires_at"]) <= now:
                    row["status"] = "expired"
                    changed = True
            if changed:
                self._write("sessions", rows)

    def create_session(
        self,
        session_uuid: str,
        teacher_id: int,
        subject_name: str,
        teacher_name: str,
        class_name: str,
        division: str,
        branch: str,
        semester: str,
        started_at: datetime,
        expires_at: datetime,
        ble_identifier: str,
    ) -> AttendanceSession:
        with _lock:
            rows = self._read("sessions")
            row = {
                "id": str(self._next_id("sessions")),
                "session_uuid": session_uuid,
                "teacher_id": str(teacher_id),
                "subject_name": subject_name,
                "teacher_name": teacher_name,
                "class_name": class_name,
                "division": division,
                "branch": branch,
                "semester": semester,
                "started_at": dt_iso(started_at),
                "expires_at": dt_iso(expires_at),
                "status": "active",
                "ble_identifier": ble_identifier,
                "created_at": dt_iso(utcnow()),
            }
            rows.append(row)
            self._write("sessions", rows)
        return self._row_to_session(row)

    def get_session_by_uuid(self, session_uuid: str) -> AttendanceSession | None:
        for row in self._read("sessions"):
            if row["session_uuid"] == session_uuid:
                return self._row_to_session(row)
        return None

    def get_session_by_ble(self, ble_identifier: str) -> AttendanceSession | None:
        for row in self._read("sessions"):
            if row["ble_identifier"] == ble_identifier:
                return self._row_to_session(row)
        return None

    def list_active_sessions(self) -> list[AttendanceSession]:
        now = utcnow()
        return [
            self._row_to_session(r)
            for r in self._read("sessions")
            if r["status"] == "active" and ensure_utc(r["expires_at"]) > now
        ]

    def list_teacher_sessions(self, teacher_id: int, page: int, per_page: int) -> tuple[list[AttendanceSession], int]:
        rows = [
            self._row_to_session(r)
            for r in self._read("sessions")
            if int(r["teacher_id"]) == teacher_id
        ]
        rows.sort(key=lambda s: s.started_at, reverse=True)
        total = len(rows)
        start = (page - 1) * per_page
        return rows[start : start + per_page], total

    def update_session_status(self, session_id: int, status: str) -> AttendanceSession | None:
        with _lock:
            rows = self._read("sessions")
            found = None
            for row in rows:
                if int(row["id"]) == session_id:
                    row["status"] = status
                    found = self._row_to_session(row)
                    break
            if found:
                self._write("sessions", rows)
            return found

    def update_session(self, session_id: int, **updates: Any) -> AttendanceSession | None:
        with _lock:
            rows = self._read("sessions")
            found = None
            for row in rows:
                if int(row["id"]) == session_id:
                    for k, v in updates.items():
                        if k in row:
                            row[k] = v.isoformat() if isinstance(v, datetime) else str(v)
                    found = self._row_to_session(row)
                    break
            if found:
                self._write("sessions", rows)
            return found

    # ── Attendance records ────────────────────────────────────────

    def _row_to_record(self, row: dict[str, str]) -> AttendanceRecord:
        return AttendanceRecord(
            id=int(row["id"]),
            session_id=int(row["session_id"]),
            student_id=int(row["student_id"]),
            marked_at=ensure_utc(row["marked_at"]),
            roll_number=row["roll_number"],
            enrollment_number=row["enrollment_number"],
            student_name=row["student_name"],
            class_name=row["class_name"],
            division=row["division"],
            phone_number=row["phone_number"],
        )

    def create_attendance_record(
        self,
        session_id: int,
        student_id: int,
        roll_number: str,
        enrollment_number: str,
        student_name: str,
        class_name: str,
        division: str,
        phone_number: str,
        marked_at: datetime | None = None,
    ) -> AttendanceRecord:
        with _lock:
            rows = self._read("attendance_records")
            if any(int(r["session_id"]) == session_id and int(r["student_id"]) == student_id for r in rows):
                raise DuplicateError("attendance")
            marked = marked_at or utcnow()
            row = {
                "id": str(self._next_id("attendance_records")),
                "session_id": str(session_id),
                "student_id": str(student_id),
                "marked_at": dt_iso(marked),
                "roll_number": roll_number,
                "enrollment_number": enrollment_number,
                "student_name": student_name,
                "class_name": class_name,
                "division": division,
                "phone_number": phone_number,
            }
            rows.append(row)
            self._write("attendance_records", rows)
        return self._row_to_record(row)

    def get_attendance_record(self, session_id: int, student_id: int) -> AttendanceRecord | None:
        for row in self._read("attendance_records"):
            if int(row["session_id"]) == session_id and int(row["student_id"]) == student_id:
                return self._row_to_record(row)
        return None

    def list_session_records(self, session_id: int) -> list[AttendanceRecord]:
        records = [
            self._row_to_record(r)
            for r in self._read("attendance_records")
            if int(r["session_id"]) == session_id
        ]
        records.sort(key=lambda r: r.marked_at)
        return records

    def count_records_for_sessions(self, session_ids: list[int]) -> dict[int, int]:
        counts: dict[int, int] = {sid: 0 for sid in session_ids}
        for row in self._read("attendance_records"):
            sid = int(row["session_id"])
            if sid in counts:
                counts[sid] += 1
        return counts

    def marked_session_ids_for_student(self, session_ids: list[int], student_id: int) -> set[int]:
        if not session_ids:
            return set()
        return {
            int(r["session_id"])
            for r in self._read("attendance_records")
            if int(r["student_id"]) == student_id and int(r["session_id"]) in session_ids
        }

    def list_student_history(self, student_id: int, page: int, per_page: int) -> tuple[list[AttendanceRecord], int]:
        records = [
            self._row_to_record(r)
            for r in self._read("attendance_records")
            if int(r["student_id"]) == student_id
        ]
        records.sort(key=lambda r: r.marked_at, reverse=True)
        total = len(records)
        start = (page - 1) * per_page
        page_records = records[start : start + per_page]
        sessions = {s.id: s for s in [self._row_to_session(r) for r in self._read("sessions")]}
        for rec in page_records:
            rec.session = sessions.get(rec.session_id)
        return page_records, total

    def count_attendance_records(self) -> int:
        return len(self._read("attendance_records"))

    # ── Excel export ──────────────────────────────────────────────

    def export_excel(self, output_path: str | Path) -> Path:
        try:
            from openpyxl import Workbook
        except ImportError as e:
            raise RuntimeError("Install openpyxl: pip install openpyxl") from e

        wb = Workbook()
        wb.remove(wb.active)
        for name in TABLES:
            ws = wb.create_sheet(title=name)
            fields = TABLES[name]
            ws.append(fields)
            for row in self._read(name):
                ws.append([row.get(f, "") for f in fields])
        path = Path(output_path)
        path.parent.mkdir(parents=True, exist_ok=True)
        wb.save(path)
        return path


def init_store(data_dir: str | Path) -> DataStore:
    global _store
    _store = DataStore(data_dir)
    return _store


def get_store() -> DataStore:
    if _store is None:
        raise RuntimeError("Data store not initialized")
    return _store
