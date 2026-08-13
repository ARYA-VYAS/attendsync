# AttendSync CSV Data Files

All application data is stored as CSV files in this directory. Files are created automatically on first run.

| File | Description |
|------|-------------|
| `users.csv` | Login accounts (email, role, password hash) |
| `student_profiles.csv` | Student registration details and device binding |
| `teacher_profiles.csv` | Teacher registration details |
| `sessions.csv` | Attendance sessions (subject, class, BLE id, status) |
| `attendance_records.csv` | Per-session attendance marks |

Open any file in Excel or LibreOffice Calc for inspection. Do not edit while the backend is running.
