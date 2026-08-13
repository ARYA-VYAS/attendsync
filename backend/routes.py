import math
import uuid
from datetime import timedelta
from io import BytesIO
from pathlib import Path

from flask import Blueprint, request, jsonify, send_file, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from pydantic import BaseModel, EmailStr, Field, ValidationError

from storage import get_store
from storage.store import DuplicateError
from storage.models import AttendanceSession, StudentProfile, ensure_utc, utcnow
from auth import (
    generate_user_uuid, hash_password, verify_password, create_token,
    require_role, generate_ble_identifier,
)
from pdf import generate_attendance_pdf

api = Blueprint("api", __name__)


class StudentRegisterSchema(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    enrollment_number: str = Field(min_length=1, max_length=50)
    roll_number: str = Field(min_length=1, max_length=50)
    class_name: str = Field(min_length=1, max_length=100)
    division: str = Field(min_length=1, max_length=50)
    branch: str = Field(min_length=1, max_length=100)
    semester: str = Field(min_length=1, max_length=20)
    academic_year: str = Field(min_length=1, max_length=20)
    personal_email: EmailStr
    college_email: EmailStr
    phone_number: str = Field(min_length=5, max_length=30)
    home_location: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    device_id: str = Field(min_length=16, max_length=64)


class TeacherRegisterSchema(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    faculty_id: str = Field(min_length=1, max_length=50)
    email: EmailStr
    phone_number: str = Field(min_length=5, max_length=30)
    password: str = Field(min_length=8, max_length=128)


class LoginSchema(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class CreateSessionSchema(BaseModel):
    subject_name: str = Field(min_length=1, max_length=200)
    teacher_name: str = Field(min_length=1, max_length=200)
    class_name: str = Field(min_length=1, max_length=100)
    division: str = Field(min_length=1, max_length=50)
    branch: str = Field(min_length=1, max_length=100)
    semester: str = Field(min_length=1, max_length=20)


class MarkAttendanceSchema(BaseModel):
    session_uuid: str = Field(min_length=1)
    device_id: str = Field(min_length=16, max_length=64)


class DeviceRegisterSchema(BaseModel):
    device_id: str = Field(min_length=16, max_length=64)


class DeviceResetSchema(BaseModel):
    device_id: str = Field(min_length=16, max_length=64)
    reset_secret: str


def error_response(code: str, message: str, status: int = 400):
    return jsonify({"error": {"code": code, "message": message}}), status


def validate_body(schema_class, data):
    try:
        return schema_class(**data), None
    except ValidationError as e:
        msg = e.errors()[0]["msg"]
        return None, error_response("VALIDATION_ERROR", msg, 422)


def session_to_public(s: AttendanceSession, include_ble=False):
    now = utcnow()
    expires_at = ensure_utc(s.expires_at)
    remaining = max(0, int((expires_at - now).total_seconds()))
    data = {
        "session_uuid": s.session_uuid,
        "subject_name": s.subject_name,
        "teacher_name": s.teacher_name,
        "class_name": s.class_name,
        "division": s.division,
        "branch": s.branch,
        "semester": s.semester,
        "started_at": s.started_at.isoformat(),
        "expires_at": s.expires_at.isoformat(),
        "status": s.status if expires_at > now else "expired",
        "remaining_seconds": remaining,
    }
    if include_ble:
        data["ble_identifier"] = s.ble_identifier
    return data


def student_profile_dict(profile: StudentProfile, user_name: str):
    return {
        "full_name": user_name,
        "enrollment_number": profile.enrollment_number,
        "roll_number": profile.roll_number,
        "class_name": profile.class_name,
        "division": profile.division,
        "branch": profile.branch,
        "semester": profile.semester,
        "academic_year": profile.academic_year,
        "personal_email": profile.personal_email,
        "college_email": profile.college_email,
        "phone_number": profile.phone_number,
        "home_location": profile.home_location,
    }


@api.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "storage": "csv"})


@api.route("/export/excel", methods=["GET"])
@jwt_required()
def export_excel():
    store = get_store()
    identity = get_jwt_identity()
    if identity["role"] != "teacher":
        return error_response("FORBIDDEN", "Access denied.", 403)
    out = Path(current_app.config["DATA_DIR"]) / "attendsync_export.xlsx"
    store.export_excel(out)
    return send_file(out, as_attachment=True, download_name="attendsync_data.xlsx")


@api.route("/auth/student/register", methods=["POST"])
def student_register():
    body, err = validate_body(StudentRegisterSchema, request.get_json(silent=True) or {})
    if err:
        return err

    store = get_store()
    if store.get_user_by_email(body.college_email):
        return error_response("EMAIL_EXISTS", "College email already registered.", 409)
    if store.get_student_profile_by_enrollment(body.enrollment_number):
        return error_response("ENROLLMENT_EXISTS", "Enrollment number already registered.", 409)
    if store.get_student_profile_by_device_id(body.device_id):
        return error_response("DEVICE_BOUND", "This device is already registered to another student.", 409)

    user = store.create_user(
        uuid=generate_user_uuid("usr"),
        role="student",
        name=body.full_name,
        email=body.college_email,
        password_hash=hash_password(body.password),
    )
    store.create_student_profile(
        user_id=user.id,
        enrollment_number=body.enrollment_number,
        roll_number=body.roll_number,
        class_name=body.class_name,
        division=body.division,
        branch=body.branch,
        semester=body.semester,
        academic_year=body.academic_year,
        personal_email=body.personal_email,
        college_email=body.college_email,
        phone_number=body.phone_number,
        home_location=body.home_location,
        device_id=body.device_id,
    )

    token = create_token(user)
    return jsonify({"token": token, "user": {"id": user.uuid, "role": user.role, "name": user.name}}), 201


@api.route("/auth/teacher/register", methods=["POST"])
def teacher_register():
    body, err = validate_body(TeacherRegisterSchema, request.get_json(silent=True) or {})
    if err:
        return err

    store = get_store()
    if store.get_user_by_email(body.email):
        return error_response("EMAIL_EXISTS", "Email already registered.", 409)
    if store.get_teacher_profile_by_faculty_id(body.faculty_id):
        return error_response("FACULTY_EXISTS", "Faculty ID already registered.", 409)

    user = store.create_user(
        uuid=generate_user_uuid("tch"),
        role="teacher",
        name=body.full_name,
        email=body.email,
        password_hash=hash_password(body.password),
    )
    store.create_teacher_profile(user.id, body.faculty_id, body.phone_number)

    token = create_token(user)
    return jsonify({"token": token, "user": {"id": user.uuid, "role": user.role, "name": user.name}}), 201


@api.route("/auth/login", methods=["POST"])
def login():
    body, err = validate_body(LoginSchema, request.get_json(silent=True) or {})
    if err:
        return err

    user = get_store().get_user_by_email(body.email)
    if not user or not verify_password(user.password_hash, body.password):
        return error_response("INVALID_CREDENTIALS", "Invalid email or password.", 401)

    token = create_token(user)
    return jsonify({"token": token, "user": {"id": user.uuid, "role": user.role, "name": user.name}})


@api.route("/auth/me", methods=["GET"])
@jwt_required()
def auth_me():
    identity = get_jwt_identity()
    store = get_store()
    user = store.get_user_by_id(identity["id"], attach_profiles=True)
    if not user:
        return error_response("UNAUTHORIZED", "User not found.", 401)
    data = {"id": user.uuid, "role": user.role, "name": user.name, "email": user.email}
    if user.role == "student" and user.student_profile:
        data["profile"] = student_profile_dict(user.student_profile, user.name)
    elif user.role == "teacher" and user.teacher_profile:
        data["profile"] = {
            "full_name": user.name,
            "faculty_id": user.teacher_profile.faculty_id,
            "phone_number": user.teacher_profile.phone_number,
        }
    return jsonify(data)


@api.route("/auth/logout", methods=["POST"])
@jwt_required()
def logout():
    return jsonify({"message": "Logged out successfully."})


@api.route("/student/profile", methods=["GET"])
@require_role("student")
def get_student_profile(user):
    profile = user.student_profile
    if not profile:
        return error_response("NOT_FOUND", "Profile not found.", 404)
    return jsonify(student_profile_dict(profile, user.name))


@api.route("/student/profile", methods=["PUT"])
@require_role("student")
def update_student_profile(user):
    profile = user.student_profile
    if not profile:
        return error_response("NOT_FOUND", "Profile not found.", 404)
    data = request.get_json(silent=True) or {}
    allowed = {"phone_number", "home_location", "personal_email"}
    updates = {k: data[k] for k in allowed if k in data}
    updated = get_store().update_student_profile(user.id, updates)
    return jsonify(student_profile_dict(updated, user.name))


@api.route("/student/attendance-history", methods=["GET"])
@require_role("student")
def attendance_history(user):
    page = request.args.get("page", 1, type=int)
    per_page = min(request.args.get("per_page", 20, type=int), 50)
    records, total = get_store().list_student_history(user.id, page, per_page)
    pages = max(1, math.ceil(total / per_page)) if total else 1

    history = []
    for rec in records:
        session = rec.session
        history.append({
            "subject_name": session.subject_name if session else "Unknown",
            "status": "Present",
            "marked_at": rec.marked_at.isoformat(),
            "teacher_name": session.teacher_name if session else "",
            "class_name": rec.class_name,
            "division": rec.division,
        })

    return jsonify({
        "items": history,
        "page": page,
        "per_page": per_page,
        "total": total,
        "pages": pages,
    })


@api.route("/device/register", methods=["POST"])
@require_role("student")
def device_register(user):
    body, err = validate_body(DeviceRegisterSchema, request.get_json(silent=True) or {})
    if err:
        return err

    store = get_store()
    profile = user.student_profile
    if not profile:
        return error_response("NOT_FOUND", "Profile not found.", 404)

    if profile.device_id and profile.device_id != body.device_id:
        return error_response("DEVICE_MISMATCH", "Account is bound to a different device.", 403)

    existing = store.get_student_profile_by_device_id(body.device_id)
    if existing and existing.user_id != user.id:
        return error_response("DEVICE_BOUND", "Device already registered to another account.", 409)

    store.update_student_profile(user.id, {"device_id": body.device_id})
    return jsonify({"message": "Device registered."})


@api.route("/device/reset", methods=["POST"])
def device_reset():
    body, err = validate_body(DeviceResetSchema, request.get_json(silent=True) or {})
    if err:
        return err

    if body.reset_secret != current_app.config["DEVICE_RESET_SECRET"]:
        return error_response("FORBIDDEN", "Invalid reset secret.", 403)

    store = get_store()
    profile = store.get_student_profile_by_device_id(body.device_id)
    if not profile:
        return error_response("NOT_FOUND", "Device not found.", 404)

    store.update_student_profile(profile.user_id, {"device_id": ""})
    return jsonify({"message": "Device binding reset."})


@api.route("/sessions", methods=["POST"])
@require_role("teacher")
def create_session(user):
    body, err = validate_body(CreateSessionSchema, request.get_json(silent=True) or {})
    if err:
        return err

    now = utcnow()
    duration = timedelta(minutes=current_app.config["SESSION_DURATION_MINUTES"])
    session = get_store().create_session(
        session_uuid=str(uuid.uuid4()),
        teacher_id=user.id,
        subject_name=body.subject_name,
        teacher_name=body.teacher_name,
        class_name=body.class_name,
        division=body.division,
        branch=body.branch,
        semester=body.semester,
        started_at=now,
        expires_at=now + duration,
        ble_identifier=generate_ble_identifier(),
    )
    return jsonify(session_to_public(session, include_ble=True)), 201


@api.route("/sessions/active", methods=["GET"])
@require_role("student")
def active_sessions(user):
    store = get_store()
    store.expire_stale_sessions()
    if not user.student_profile:
        return error_response("NOT_FOUND", "Profile not found.", 404)

    sessions = store.list_active_sessions()
    session_ids = [s.id for s in sessions]
    marked_ids = store.marked_session_ids_for_student(session_ids, user.id)

    result = []
    for s in sessions:
        pub = session_to_public(s)
        pub["already_marked"] = s.id in marked_ids
        result.append(pub)

    return jsonify({"sessions": result})


@api.route("/sessions/<session_uuid>", methods=["GET"])
@jwt_required()
def get_session(session_uuid):
    store = get_store()
    store.expire_stale_sessions()
    session = store.get_session_by_uuid(session_uuid)
    if not session:
        return error_response("NOT_FOUND", "Session not found.", 404)

    identity = get_jwt_identity()
    user = store.get_user_by_id(identity["id"])
    data = session_to_public(session)

    if user.role == "student":
        marked = store.get_attendance_record(session.id, user.id)
        data["already_marked"] = marked is not None
    elif user.role == "teacher" and session.teacher_id != user.id:
        return error_response("FORBIDDEN", "Access denied.", 403)

    return jsonify(data)


@api.route("/sessions/<session_uuid>/attendance", methods=["GET"])
@require_role("teacher")
def session_attendance(user, session_uuid):
    store = get_store()
    store.expire_stale_sessions()
    session = store.get_session_by_uuid(session_uuid)
    if not session:
        return error_response("NOT_FOUND", "Session not found.", 404)
    if session.teacher_id != user.id:
        return error_response("FORBIDDEN", "Access denied.", 403)

    records = store.list_session_records(session.id)
    record_rows = []
    for r in records:
        student = store.get_user_by_id(r.student_id)
        record_rows.append({
            "roll_number": r.roll_number,
            "enrollment_number": r.enrollment_number,
            "student_name": r.student_name,
            "class_name": r.class_name,
            "division": r.division,
            "marked_at": r.marked_at.isoformat(),
            "student_uuid": student.uuid if student else "",
        })

    return jsonify({
        "session": session_to_public(session),
        "present_count": len(records),
        "records": record_rows,
    })


@api.route("/sessions/<session_uuid>/close", methods=["POST"])
@require_role("teacher")
def close_session(user, session_uuid):
    store = get_store()
    session = store.get_session_by_uuid(session_uuid)
    if not session:
        return error_response("NOT_FOUND", "Session not found.", 404)
    if session.teacher_id != user.id:
        return error_response("FORBIDDEN", "Access denied.", 403)

    session = store.update_session_status(session.id, "closed")
    return jsonify(session_to_public(session))


@api.route("/sessions/<session_uuid>/pdf", methods=["GET"])
@require_role("teacher")
def export_pdf(user, session_uuid):
    store = get_store()
    session = store.get_session_by_uuid(session_uuid)
    if not session:
        return error_response("NOT_FOUND", "Session not found.", 404)
    if session.teacher_id != user.id:
        return error_response("FORBIDDEN", "Access denied.", 403)

    records = store.list_session_records(session.id)
    pdf_bytes = generate_attendance_pdf(session, records)
    return send_file(
        BytesIO(pdf_bytes),
        mimetype="application/pdf",
        as_attachment=True,
        download_name=f"attendance_{session.subject_name.replace(' ', '_')}_{session.started_at.strftime('%Y%m%d')}.pdf",
    )


@api.route("/sessions/by-ble/<ble_identifier>", methods=["GET"])
@jwt_required()
def session_by_ble(ble_identifier):
    store = get_store()
    store.expire_stale_sessions()
    session = store.get_session_by_ble(ble_identifier)
    if not session:
        return error_response("NOT_FOUND", "Session not found.", 404)

    now = utcnow()
    if session.status != "active" or ensure_utc(session.expires_at) <= now:
        return error_response("SESSION_EXPIRED", "This attendance session has expired.", 410)

    identity = get_jwt_identity()
    user = store.get_user_by_id(identity["id"])
    data = session_to_public(session)
    if user.role == "student":
        marked = store.get_attendance_record(session.id, user.id)
        data["already_marked"] = marked is not None

    return jsonify(data)


@api.route("/sessions/teacher", methods=["GET"])
@require_role("teacher")
def teacher_sessions(user):
    store = get_store()
    store.expire_stale_sessions()
    page = request.args.get("page", 1, type=int)
    per_page = min(request.args.get("per_page", 20, type=int), 50)

    sessions, total = store.list_teacher_sessions(user.id, page, per_page)
    counts = store.count_records_for_sessions([s.id for s in sessions])
    pages = max(1, math.ceil(total / per_page)) if total else 1

    result = []
    for s in sessions:
        pub = session_to_public(s)
        pub["present_count"] = counts.get(s.id, 0)
        result.append(pub)

    return jsonify({
        "items": result,
        "page": page,
        "per_page": per_page,
        "total": total,
        "pages": pages,
    })


@api.route("/sessions/<session_uuid>/student/<student_uuid>", methods=["GET"])
@require_role("teacher")
def student_details(user, session_uuid, student_uuid):
    store = get_store()
    session = store.get_session_by_uuid(session_uuid)
    if not session:
        return error_response("NOT_FOUND", "Session not found.", 404)
    if session.teacher_id != user.id:
        return error_response("FORBIDDEN", "Access denied.", 403)

    student = store.get_user_by_uuid(student_uuid, role="student")
    if not student:
        return error_response("NOT_FOUND", "Student not found.", 404)

    record = store.get_attendance_record(session.id, student.id)
    if not record:
        return error_response("NOT_FOUND", "Student did not mark attendance for this session.", 404)

    profile = store.get_student_profile_by_user_id(student.id)
    return jsonify({
        "roll_number": record.roll_number,
        "name": record.student_name,
        "enrollment_number": record.enrollment_number,
        "phone_number": record.phone_number,
        "class_name": record.class_name,
        "division": record.division,
        "branch": profile.branch if profile else "",
        "marked_at": record.marked_at.isoformat(),
    })


@api.route("/attendance/mark", methods=["POST"])
@require_role("student")
def mark_attendance(user):
    body, err = validate_body(MarkAttendanceSchema, request.get_json(silent=True) or {})
    if err:
        return err

    store = get_store()
    profile = user.student_profile
    if not profile:
        return error_response("NOT_FOUND", "Profile not found.", 404)

    if not profile.device_id or profile.device_id != body.device_id:
        return error_response("DEVICE_MISMATCH", "Device not registered for this account.", 403)

    store.expire_stale_sessions()
    session = store.get_session_by_uuid(body.session_uuid)
    if not session:
        return error_response("NOT_FOUND", "Session not found.", 404)

    now = utcnow()
    if session.status != "active" or ensure_utc(session.expires_at) <= now:
        return error_response("SESSION_EXPIRED", "This attendance session has expired.", 410)

    if store.get_attendance_record(session.id, user.id):
        return error_response("ALREADY_MARKED", "Attendance already marked for this session.", 409)

    if (
        profile.class_name.lower() != session.class_name.lower()
        or profile.division.lower() != session.division.lower()
        or profile.branch.lower() != session.branch.lower()
        or profile.semester.lower() != session.semester.lower()
    ):
        return error_response("CLASS_MISMATCH", "You are not eligible for this session.", 403)

    try:
        record = store.create_attendance_record(
            session_id=session.id,
            student_id=user.id,
            roll_number=profile.roll_number,
            enrollment_number=profile.enrollment_number,
            student_name=user.name,
            class_name=profile.class_name,
            division=profile.division,
            phone_number=profile.phone_number,
        )
    except DuplicateError:
        return error_response("ALREADY_MARKED", "Attendance already marked for this session.", 409)

    return jsonify({
        "message": "Attendance marked successfully.",
        "subject_name": session.subject_name,
        "marked_at": record.marked_at.isoformat(),
    }), 201


def apply_rate_limits(limiter):
    limiter.limit("5 per minute")(student_register)
    limiter.limit("5 per minute")(teacher_register)
    limiter.limit("10 per minute")(login)
    limiter.limit("30 per minute")(mark_attendance)
    limiter.limit("10 per minute")(create_session)
