import pytest
import uuid
from datetime import timedelta
from app import create_app
from config import TestConfig
from storage import get_store


@pytest.fixture
def app():
    app = create_app(TestConfig)
    with app.app_context():
        get_store().reset()
        yield app


@pytest.fixture
def client(app):
    return app.test_client()


STUDENT_DATA = {
    "full_name": "Arya Vyas",
    "enrollment_number": "23CSE001",
    "roll_number": "42",
    "class_name": "B.Tech CSE",
    "division": "A",
    "branch": "CSE",
    "semester": "3",
    "academic_year": "2025-26",
    "personal_email": "arya@gmail.com",
    "college_email": "arya@college.edu",
    "phone_number": "+919876543210",
    "home_location": "Ahmedabad",
    "password": "securepass123",
    "device_id": "dev_" + uuid.uuid4().hex,
}

STUDENT_B_DATA = {
    **STUDENT_DATA,
    "full_name": "Rahul Patel",
    "enrollment_number": "23CSE002",
    "roll_number": "43",
    "college_email": "rahul@college.edu",
    "personal_email": "rahul@gmail.com",
    "device_id": "dev_" + uuid.uuid4().hex,
}

TEACHER_DATA = {
    "full_name": "Prof. XYZ",
    "faculty_id": "FAC001",
    "email": "prof@college.edu",
    "phone_number": "+919876543211",
    "password": "teacherpass123",
}


def register_student(client, data=STUDENT_DATA):
    return client.post("/api/auth/student/register", json=data)


def register_teacher(client, data=TEACHER_DATA):
    return client.post("/api/auth/teacher/register", json=data)


def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


class TestHealth:
    def test_health(self, client):
        resp = client.get("/api/health")
        assert resp.status_code == 200
        assert resp.json["status"] == "ok"
        assert resp.json["storage"] == "csv"


class TestStudentRegistration:
    def test_register_success(self, client):
        resp = register_student(client)
        assert resp.status_code == 201
        assert "token" in resp.json
        assert resp.json["user"]["role"] == "student"

    def test_duplicate_email(self, client):
        register_student(client)
        resp = register_student(client)
        assert resp.status_code == 409

    def test_duplicate_device(self, client):
        register_student(client)
        data = {**STUDENT_B_DATA, "device_id": STUDENT_DATA["device_id"]}
        resp = register_student(client, data)
        assert resp.status_code == 409


class TestTeacherRegistration:
    def test_register_success(self, client):
        resp = register_teacher(client)
        assert resp.status_code == 201
        assert resp.json["user"]["role"] == "teacher"

    def test_duplicate_email(self, client):
        register_teacher(client)
        resp = register_teacher(client)
        assert resp.status_code == 409


class TestLogin:
    def test_login_success(self, client):
        register_student(client)
        resp = client.post("/api/auth/login", json={
            "email": STUDENT_DATA["college_email"],
            "password": STUDENT_DATA["password"],
        })
        assert resp.status_code == 200
        assert "token" in resp.json

    def test_invalid_login(self, client):
        register_student(client)
        resp = client.post("/api/auth/login", json={
            "email": STUDENT_DATA["college_email"],
            "password": "wrongpassword",
        })
        assert resp.status_code == 401


class TestDeviceBinding:
    def test_device_bound_on_register(self, client):
        resp = register_student(client)
        token = resp.json["token"]
        me = client.get("/api/auth/me", headers=auth_header(token))
        assert me.status_code == 200

    def test_device_reset(self, client):
        register_student(client)
        resp = client.post("/api/device/reset", json={
            "device_id": STUDENT_DATA["device_id"],
            "reset_secret": "test-reset-secret",
        })
        assert resp.status_code == 200


class TestSessions:
    def _setup(self, client):
        s_resp = register_student(client)
        t_resp = register_teacher(client)
        return s_resp.json["token"], t_resp.json["token"]

    def test_create_session(self, client):
        _, t_token = self._setup(client)
        resp = client.post("/api/sessions", json={
            "subject_name": "Data Structures",
            "teacher_name": "Prof. XYZ",
            "class_name": "B.Tech CSE",
            "division": "A",
            "branch": "CSE",
            "semester": "3",
        }, headers=auth_header(t_token))
        assert resp.status_code == 201
        assert resp.json["status"] == "active"
        assert "ble_identifier" in resp.json

    def test_active_sessions(self, client):
        s_token, t_token = self._setup(client)
        client.post("/api/sessions", json={
            "subject_name": "Data Structures",
            "teacher_name": "Prof. XYZ",
            "class_name": "B.Tech CSE",
            "division": "A",
            "branch": "CSE",
            "semester": "3",
        }, headers=auth_header(t_token))

        resp = client.get("/api/sessions/active", headers=auth_header(s_token))
        assert resp.status_code == 200
        assert len(resp.json["sessions"]) >= 1


class TestAttendance:
    def _create_session(self, client, t_token):
        resp = client.post("/api/sessions", json={
            "subject_name": "Data Structures",
            "teacher_name": "Prof. XYZ",
            "class_name": "B.Tech CSE",
            "division": "A",
            "branch": "CSE",
            "semester": "3",
        }, headers=auth_header(t_token))
        return resp.json

    def test_mark_attendance_success(self, client):
        s_resp = register_student(client)
        t_resp = register_teacher(client)
        s_token = s_resp.json["token"]
        t_token = t_resp.json["token"]
        session = self._create_session(client, t_token)

        resp = client.post("/api/attendance/mark", json={
            "session_uuid": session["session_uuid"],
            "device_id": STUDENT_DATA["device_id"],
        }, headers=auth_header(s_token))
        assert resp.status_code == 201

    def test_duplicate_attendance(self, client):
        s_resp = register_student(client)
        t_resp = register_teacher(client)
        s_token = s_resp.json["token"]
        t_token = t_resp.json["token"]
        session = self._create_session(client, t_token)

        client.post("/api/attendance/mark", json={
            "session_uuid": session["session_uuid"],
            "device_id": STUDENT_DATA["device_id"],
        }, headers=auth_header(s_token))

        resp = client.post("/api/attendance/mark", json={
            "session_uuid": session["session_uuid"],
            "device_id": STUDENT_DATA["device_id"],
        }, headers=auth_header(s_token))
        assert resp.status_code == 409
        assert get_store().count_attendance_records() == 1

    def test_student_b_marks_same_session(self, client):
        register_student(client)
        s_b_resp = register_student(client, STUDENT_B_DATA)
        t_resp = register_teacher(client)
        s_b_token = s_b_resp.json["token"]
        t_token = t_resp.json["token"]
        session = self._create_session(client, t_token)

        resp = client.post("/api/attendance/mark", json={
            "session_uuid": session["session_uuid"],
            "device_id": STUDENT_B_DATA["device_id"],
        }, headers=auth_header(s_b_token))
        assert resp.status_code == 201

    def test_expired_session_rejected(self, client):
        from storage.models import utcnow

        s_resp = register_student(client)
        t_resp = register_teacher(client)
        s_token = s_resp.json["token"]
        t_token = t_resp.json["token"]
        session = self._create_session(client, t_token)

        store = get_store()
        s = store.get_session_by_uuid(session["session_uuid"])
        store.update_session(s.id, expires_at=utcnow() - timedelta(minutes=1), status="expired")

        resp = client.post("/api/attendance/mark", json={
            "session_uuid": session["session_uuid"],
            "device_id": STUDENT_DATA["device_id"],
        }, headers=auth_header(s_token))
        assert resp.status_code == 410


class TestAuthorization:
    def test_student_cannot_create_session(self, client):
        s_resp = register_student(client)
        s_token = s_resp.json["token"]
        resp = client.post("/api/sessions", json={
            "subject_name": "Test",
            "teacher_name": "Prof",
            "class_name": "B.Tech CSE",
            "division": "A",
            "branch": "CSE",
            "semester": "3",
        }, headers=auth_header(s_token))
        assert resp.status_code == 403

    def test_teacher_cannot_mark_attendance(self, client):
        t_resp = register_teacher(client)
        t_token = t_resp.json["token"]
        resp = client.post("/api/attendance/mark", json={
            "session_uuid": "fake-uuid",
            "device_id": "fake-device-id-1234567890ab",
        }, headers=auth_header(t_token))
        assert resp.status_code == 403


class TestPDF:
    def test_pdf_generation(self, client):
        s_resp = register_student(client)
        t_resp = register_teacher(client)
        s_token = s_resp.json["token"]
        t_token = t_resp.json["token"]

        session_resp = client.post("/api/sessions", json={
            "subject_name": "Data Structures",
            "teacher_name": "Prof. XYZ",
            "class_name": "B.Tech CSE",
            "division": "A",
            "branch": "CSE",
            "semester": "3",
        }, headers=auth_header(t_token))
        session = session_resp.json

        client.post("/api/attendance/mark", json={
            "session_uuid": session["session_uuid"],
            "device_id": STUDENT_DATA["device_id"],
        }, headers=auth_header(s_token))

        client.post(f"/api/sessions/{session['session_uuid']}/close", headers=auth_header(t_token))

        resp = client.get(
            f"/api/sessions/{session['session_uuid']}/pdf",
            headers=auth_header(t_token),
        )
        assert resp.status_code == 200
        assert resp.content_type == "application/pdf"
        assert len(resp.data) > 100


class TestConcurrency:
    def test_many_students_mark_attendance(self, client):
        t_resp = register_teacher(client)
        t_token = t_resp.json["token"]

        session_resp = client.post("/api/sessions", json={
            "subject_name": "Operating Systems",
            "teacher_name": "Prof. XYZ",
            "class_name": "B.Tech CSE",
            "division": "A",
            "branch": "CSE",
            "semester": "3",
        }, headers=auth_header(t_token))
        assert session_resp.status_code == 201
        session_uuid = session_resp.json["session_uuid"]

        for i in range(10):
            data = {
                **STUDENT_DATA,
                "full_name": f"Student {i}",
                "enrollment_number": f"23CSE1{i:02d}",
                "roll_number": str(50 + i),
                "college_email": f"student{i}@college.edu",
                "personal_email": f"student{i}@gmail.com",
                "device_id": f"dev_{uuid.uuid4().hex}",
            }
            reg = register_student(client, data)
            assert reg.status_code == 201
            mark = client.post("/api/attendance/mark", json={
                "session_uuid": session_uuid,
                "device_id": data["device_id"],
            }, headers=auth_header(reg.json["token"]))
            assert mark.status_code == 201

        attendance = client.get(
            f"/api/sessions/{session_uuid}/attendance",
            headers=auth_header(t_token),
        )
        assert attendance.status_code == 200
        assert attendance.json["present_count"] == 10

    def test_duplicate_mark_rejected(self, client):
        s_resp = register_student(client)
        t_resp = register_teacher(client)
        s_token = s_resp.json["token"]
        t_token = t_resp.json["token"]

        session_resp = client.post("/api/sessions", json={
            "subject_name": "DBMS",
            "teacher_name": "Prof. XYZ",
            "class_name": "B.Tech CSE",
            "division": "A",
            "branch": "CSE",
            "semester": "3",
        }, headers=auth_header(t_token))
        session_uuid = session_resp.json["session_uuid"]

        payload = {"session_uuid": session_uuid, "device_id": STUDENT_DATA["device_id"]}
        first = client.post("/api/attendance/mark", json=payload, headers=auth_header(s_token))
        second = client.post("/api/attendance/mark", json=payload, headers=auth_header(s_token))
        assert first.status_code == 201
        assert second.status_code == 409
