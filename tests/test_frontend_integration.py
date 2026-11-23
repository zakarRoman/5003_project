"""Live backend + frontend integration and rendered-DOM verification."""

from __future__ import annotations

import os
import re
import subprocess
import sys
import time
from pathlib import Path

import pytest
import requests

PROJECT_ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = PROJECT_ROOT / "backend"
BACKEND_PKGS = BACKEND_DIR / ".packages"
FRONTEND_DIR = PROJECT_ROOT / "frontend"
CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

BACKEND_URL = "http://127.0.0.1:8000"
VITE_PORT = 15173
VITE_URL = f"http://127.0.0.1:{VITE_PORT}"


def _wait_http_ok(url: str, proc: subprocess.Popen[str], timeout: float = 15.0) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        if proc.poll() is not None:
            stdout, stderr = proc.communicate(timeout=2)
            pytest.fail(f"Process for {url} exited early ({proc.returncode}):\n{stdout}\n{stderr}")
        try:
            r = requests.get(url, timeout=1.0)
            if r.status_code == 200:
                return
        except requests.RequestException:
            pass
        time.sleep(0.25)
    pytest.fail(f"Timed out waiting for {url}")


@pytest.fixture(scope="module")
def live_stack() -> tuple[str, str]:
    """Start FastAPI on :8000 and Vite dev server on :15173."""
    env = os.environ.copy()
    existing_pp = env.get("PYTHONPATH", "")
    env["PYTHONPATH"] = f"{BACKEND_DIR}:{BACKEND_PKGS}" + (f":{existing_pp}" if existing_pp else "")

    backend_proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000"],
        cwd=str(BACKEND_DIR),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    vite_proc: subprocess.Popen[str] | None = None
    try:
        _wait_http_ok(f"{BACKEND_URL}/api/health", backend_proc, timeout=15.0)

        vite_proc = subprocess.Popen(
            ["npm", "run", "dev", "--", "--host", "127.0.0.1", "--port", str(VITE_PORT)],
            cwd=str(FRONTEND_DIR),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        _wait_http_ok(VITE_URL, vite_proc, timeout=15.0)
        yield BACKEND_URL, VITE_URL
    finally:
        for proc in (vite_proc, backend_proc):
            if proc is not None and proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait(timeout=5)


def test_vite_proxy_and_spa_assets(live_stack: tuple[str, str]) -> None:
    backend_url, vite_url = live_stack

    # 1. Vite dev server serves index.html and proxies /api/* to FastAPI
    html_resp = requests.get(vite_url, timeout=5)
    assert html_resp.status_code == 200
    assert '<div id="root">' in html_resp.text

    for endpoint in (
        "/api/health",
        "/api/meta/schema",
        "/api/meta/filters",
        "/api/analytics/overview",
        "/api/analytics/sales-trends",
        "/api/analytics/rfm?sample_limit=50",
        "/api/analytics/top-products?limit=5",
        "/api/analytics/sellers?page=1&page_size=5",
        "/api/analytics/repeat-purchase",
        "/api/orders?page=1&page_size=5",
        "/api/customers?page=1&page_size=5",
    ):
        r = requests.get(f"{vite_url}{endpoint}", timeout=10)
        assert r.status_code == 200, f"Vite proxy failed for {endpoint}: {r.status_code} {r.text}"

    # 2. Built SPA served directly by FastAPI (frontend/dist)
    spa_resp = requests.get(backend_url, timeout=5)
    assert spa_resp.status_code == 200
    assert '<div id="root">' in spa_resp.text
    asset_matches = re.findall(r'(?:src|href)="(/assets/[^"]+)"', spa_resp.text)
    assert len(asset_matches) >= 2, f"Expected built JS/CSS assets in SPA HTML, got: {spa_resp.text}"
    for asset in asset_matches:
        ar = requests.get(f"{backend_url}{asset}", timeout=5)
        assert ar.status_code == 200, f"Asset {asset} returned {ar.status_code}"


def test_headless_chrome_renders_live_overview(live_stack: tuple[str, str]) -> None:
    if not Path(CHROME_BIN).exists():
        pytest.skip("Google Chrome binary not present")

    backend_url, _ = live_stack
    result = subprocess.run(
        [
            CHROME_BIN,
            "--headless=new",
            "--disable-gpu",
            "--no-sandbox",
            "--virtual-time-budget=6000",
            "--dump-dom",
            backend_url,
        ],
        capture_output=True,
        text=True,
        timeout=20,
    )
    assert result.returncode == 0, f"Chrome failed: {result.stderr}"
    dom = result.stdout
    assert "Mercado Ledger" in dom or "Executive Overview" in dom
    # Verify live KPI data from /api/analytics/overview rendered into DOM (99,441 total orders)
    assert "99,441" in dom, "Expected live KPI value '99,441' to render in DOM"
    assert "Uncaught" not in result.stderr
