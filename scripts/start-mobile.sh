#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/mobile"

if [ ! -d node_modules ]; then
  echo "node_modules not found. Run ./install.sh first."
  exit 1
fi

npx expo start --lan
