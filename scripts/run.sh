#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${ROOT_DIR}"

if [ -x "${ROOT_DIR}/.venv/bin/python" ]; then
  PYTHON_BIN="${ROOT_DIR}/.venv/bin/python"
elif [ -x "${ROOT_DIR}/venv/bin/python" ]; then
  PYTHON_BIN="${ROOT_DIR}/venv/bin/python"
elif command -v python3 >/dev/null 2>&1; then
  PYTHON_BIN="python3"
elif command -v python >/dev/null 2>&1; then
  PYTHON_BIN="python"
else
  echo "ERROR: Python is not installed or not available in PATH." >&2
  exit 1
fi

echo "[1/3] Checking Python dependencies..."
if ! "${PYTHON_BIN}" -c "import django" >/dev/null 2>&1; then
  "${PYTHON_BIN}" -m pip install --no-cache-dir -r requirements.txt
fi

echo "[2/3] Applying database migrations..."
"${PYTHON_BIN}" manage.py migrate --noinput

PORT_NUM="${PORT:-8000}"
echo "[3/3] Starting CastraVision backend on 0.0.0.0:${PORT_NUM}..."

if "${PYTHON_BIN}" -m gunicorn --version >/dev/null 2>&1; then
  exec "${PYTHON_BIN}" -m gunicorn CastraVision.wsgi:application \
    --bind "0.0.0.0:${PORT_NUM}" \
    --worker-class gthread \
    --workers "${WEB_CONCURRENCY:-1}" \
    --threads "${GUNICORN_THREADS:-4}" \
    --timeout "${GUNICORN_TIMEOUT:-120}" \
    --keep-alive 5 \
    --max-requests "${GUNICORN_MAX_REQUESTS:-1000}" \
    --max-requests-jitter 100 \
    --access-logfile - \
    --error-logfile -
fi

exec "${PYTHON_BIN}" manage.py runserver "0.0.0.0:${PORT_NUM}"

