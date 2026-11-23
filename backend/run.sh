#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PYTHONPATH="${SCRIPT_DIR}:${SCRIPT_DIR}/.packages:${PYTHONPATH:-}"

PYTHON_BIN="${PYTHON_BIN:-/opt/miniconda3/envs/gemini/bin/python}"
HOST="${HOST:-127.0.0.1}"
PORT="${PORT:-8000}"

exec "$PYTHON_BIN" -m uvicorn main:app --host "$HOST" --port "$PORT"
