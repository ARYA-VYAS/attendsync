# AttendSync

Classroom attendance app — React Native mobile + Flask API + CSV storage (no database).

```
┌─────────────┐     Wi‑Fi      ┌─────────────┐     CSV files
│  Expo Go    │ ─────────────► │  Flask API  │ ─────────────► backend/data/
│  (mobile)   │                │  :5000      │                (open in Excel)
└─────────────┘                └─────────────┘
```

---

## Project structure

```
attendsync/
├── install.sh                 # One-time setup
├── scripts/
│   ├── start-backend.sh       # Run Flask API
│   └── start-mobile.sh        # Run Expo dev server
├── backend/
│   ├── app.py                 # Entry point
│   ├── auth.py                # JWT & passwords
│   ├── config.py              # Settings
│   ├── routes.py              # API endpoints
│   ├── pdf.py                 # PDF export
│   ├── requirements.txt
│   ├── .env.example
│   ├── data/                  # CSV storage (auto-created)
│   ├── storage/               # CSV read/write layer
│   │   ├── store.py
│   │   └── models.py
│   └── tests/
│       ├── test_app.py
│       └── test_security.py
└── mobile/
    ├── app.config.ts          # API URL → extra.apiBaseUrl
    ├── package.json
    └── src/
        ├── App.tsx
        ├── config.ts
        ├── components/
        ├── navigation/
        ├── screens/
        │   ├── auth/          # Login & register
        │   ├── student/       # Student flows
        │   ├── teacher/       # Teacher flows
        │   └── shared/        # Profile
        ├── services/
        └── types/
```

---

## Quick start

### 1. Install (one time)

```bash
cd attendsync
chmod +x install.sh scripts/*.sh
./install.sh
```

### 2. Set your computer IP

Edit `mobile/app.config.ts`:

```typescript
extra: {
  apiBaseUrl: "http://YOUR_LAN_IP:5000/api",
}
```

Find IP: `hostname -I`

### 3. Run

**Terminal 1 — Backend:**
```bash
./scripts/start-backend.sh
```

**Terminal 2 — Mobile:**
```bash
./scripts/start-mobile.sh
```

**Phone:** Install Expo Go (SDK 54) → scan QR → same Wi‑Fi as laptop.

---

## Data storage

All records saved to `backend/data/*.csv`:

| File | Contents |
|------|----------|
| `users.csv` | Accounts |
| `student_profiles.csv` | Students |
| `teacher_profiles.csv` | Teachers |
| `sessions.csv` | Sessions |
| `attendance_records.csv` | Attendance marks |

Open in **Excel** anytime. Export all sheets: `GET /api/export/excel` (teacher login).

---

## Requirements

| Machine | Install |
|---------|---------|
| **Laptop** | Python 3.10+, Node.js 18+ |
| **Phone** | Expo Go app |

No PostgreSQL. No Docker.

---

## Tests

```bash
cd backend
source .venv/bin/activate
pytest
```

---

## App flow

1. **Teacher** registers → creates 5‑minute session
2. **Student** registers (device-bound) → finds session → marks attendance
3. **Teacher** sees live list → ends session → exports PDF
4. Everything saved to CSV automatically

---

## Environment (`backend/.env`)

| Variable | Default | Purpose |
|----------|---------|---------|
| `DATA_DIR` | `./data` | CSV folder |
| `SESSION_DURATION_MINUTES` | `5` | Session length |
| `SECRET_KEY` | — | Flask secret |
| `JWT_SECRET_KEY` | — | Token signing |

Copy from `.env.example` on first install.
