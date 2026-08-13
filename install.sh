#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "=== AttendSync: install dependencies ==="

echo ""
echo "[1/2] Backend (Python venv + pip)..."
cd "$ROOT/backend"
python3 -m venv .venv
# shellcheck disable=SC1091
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
if [ ! -f .env ]; then cp .env.example .env; fi
deactivate

echo ""
echo "[2/2] Mobile (npm)..."
cd "$ROOT/mobile"
npm install --legacy-peer-deps

echo ""
echo "=== Done ==="
echo "Run: ./scripts/start-backend.sh"
echo "Run: ./scripts/start-mobile.sh"
