"""Security-focused backend tests for AttendSync."""
import uuid
import pytest
from app import create_app
from config import TestConfig
from storage import get_store
from tests.test_app import (
    STUDENT_DATA, STUDENT_B_DATA, TEACHER_DATA,
    register_student, register_teacher, auth_header,
)


@pytest.fixture
def client():
    app = create_app(TestConfig)
    with app.app_context():
        get_store().reset()
    with app.test_client() as c:
        yield c


class TestSecurityIsolation:
    def test_unauthenticated_access_denied(self, client):
        endpoints = [
            ("/api/auth/me", "GET"),
            ("/api/sessions/active", "GET"),
            ("/api/attendance/mark", "POST"),
            ("/api/sessions", "POST"),
        ]
        for path, method in endpoints:
            resp = client.open(path, method=method, json={})
            assert resp.status_code in (401, 422), f"{method} {path} should require auth"

    def test_student_cannot_access_teacher_session_attendance(self, client):
        s_resp = register_student(client)
        t_resp = register_teacher(client)
        s_token = s_resp.json["token"]
        t_token = t_resp.json["token"]

        session = client.post("/api/sessions", json={
            "subject_name": "Test", "teacher_name": "Prof",
            "class_name": "B.Tech CSE", "division": "A",
            "branch": "CSE", "semester": "3",
        }, headers=auth_header(t_token)).json

        resp = client.get(
            f"/api/sessions/{session['session_uuid']}/attendance",
            headers=auth_header(s_token),
        )
        assert resp.status_code == 403

    def test_teacher_cannot_access_other_teacher_session(self, client):
        t2_data = {**TEACHER_DATA, "email": "prof2@college.edu", "faculty_id": "FAC002"}
        t2_resp = register_teacher(client, t2_data)
        t1_data = {**TEACHER_DATA, "email": "prof1@college.edu", "faculty_id": "FAC001"}
        t1_resp = register_teacher(client, t1_data)
        t1_token = t1_resp.json["token"]
        t2_token = t2_resp.json["token"]

        session = client.post("/api/sessions", json={
            "subject_name": "Test", "teacher_name": "Prof",
            "class_name": "B.Tech CSE", "division": "A",
            "branch": "CSE", "semester": "3",
        }, headers=auth_header(t2_token)).json

        resp = client.get(
            f"/api/sessions/{session['session_uuid']}/attendance",
            headers=auth_header(t1_token),
        )
        assert resp.status_code == 403

    def test_device_reset_requires_secret(self, client):
        register_student(client)
        resp = client.post("/api/device/reset", json={
            "device_id": STUDENT_DATA["device_id"],
            "reset_secret": "wrong-secret",
        })
        assert resp.status_code == 403

    def test_password_not_in_response(self, client):
        resp = register_student(client)
        assert "password" not in str(resp.json).lower()
        assert "password_hash" not in str(resp.json).lower()

    def test_jwt_not_exposing_sensitive_data(self, client):
        resp = register_student(client)
        token = resp.json["token"]
        me = client.get("/api/auth/me", headers=auth_header(token))
        data = me.json
        assert "password" not in data
        assert "device_id" not in str(data)


class TestSecurityConstraints:
    def test_class_mismatch_rejected(self, client):
        s_data = {**STUDENT_DATA, "class_name": "B.Tech IT", "device_id": "dev_" + uuid.uuid4().hex}
        s_data["enrollment_number"] = "23IT001"
        s_data["college_email"] = "it@college.edu"
        s_resp = register_student(client, s_data)
        t_resp = register_teacher(client)
        s_token = s_resp.json["token"]
        t_token = t_resp.json["token"]

        session = client.post("/api/sessions", json={
            "subject_name": "Test", "teacher_name": "Prof",
            "class_name": "B.Tech CSE", "division": "A",
            "branch": "CSE", "semester": "3",
        }, headers=auth_header(t_token)).json

        resp = client.post("/api/attendance/mark", json={
            "session_uuid": session["session_uuid"],
            "device_id": s_data["device_id"],
        }, headers=auth_header(s_token))
        assert resp.status_code == 403

    def test_wrong_device_rejected(self, client):
        s_resp = register_student(client)
        t_resp = register_teacher(client)
        s_token = s_resp.json["token"]
        t_token = t_resp.json["token"]

        session = client.post("/api/sessions", json={
            "subject_name": "Test", "teacher_name": "Prof",
            "class_name": "B.Tech CSE", "division": "A",
            "branch": "CSE", "semester": "3",
        }, headers=auth_header(t_token)).json

        resp = client.post("/api/attendance/mark", json={
            "session_uuid": session["session_uuid"],
            "device_id": "fake-device-id-1234567890ab",
        }, headers=auth_header(s_token))
        assert resp.status_code == 403
