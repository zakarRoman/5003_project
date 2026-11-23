"""REST API verification suite against live Uvicorn/FastAPI server & db/olist.db."""

from __future__ import annotations

import os
import sqlite3
import subprocess
import sys
import time
import uuid
from pathlib import Path

import pytest
import requests

PROJECT_ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = PROJECT_ROOT / "backend"
BACKEND_PKGS = BACKEND_DIR / ".packages"
TEST_PORT = 18000
BASE_URL = f"http://127.0.0.1:{TEST_PORT}"


@pytest.fixture(scope="module")
def api_server() -> str:
    """Start Uvicorn on a dedicated test port and tear it down after tests."""
    env = os.environ.copy()
    existing_pp = env.get("PYTHONPATH", "")
    env["PYTHONPATH"] = f"{BACKEND_DIR}:{BACKEND_PKGS}" + (f":{existing_pp}" if existing_pp else "")

    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", str(TEST_PORT)],
        cwd=str(BACKEND_DIR),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    try:
        deadline = time.time() + 15.0
        while time.time() < deadline:
            if proc.poll() is not None:
                stdout, stderr = proc.communicate(timeout=2)
                pytest.fail(f"Uvicorn exited early ({proc.returncode}):\n{stdout}\n{stderr}")
            try:
                r = requests.get(f"{BASE_URL}/api/health", timeout=1.0)
                if r.status_code == 200:
                    break
            except requests.RequestException:
                pass
            time.sleep(0.25)
        else:
            pytest.fail("Timed out waiting for Uvicorn /api/health to respond")

        yield BASE_URL
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=5)


@pytest.fixture(scope="module")
def http(api_server: str) -> requests.Session:
    with requests.Session() as s:
        yield s


@pytest.fixture(scope="module")
def sample_refs() -> dict[str, str]:
    """Read one existing product_id and seller_id from db/olist.db for order creation tests."""
    conn = sqlite3.connect(PROJECT_ROOT / "db" / "olist.db")
    try:
        product_id = conn.execute("SELECT product_id FROM products LIMIT 1").fetchone()[0]
        seller_id = conn.execute("SELECT seller_id FROM sellers LIMIT 1").fetchone()[0]
        return {"product_id": product_id, "seller_id": seller_id}
    finally:
        conn.close()


def test_health_and_meta_endpoints(api_server: str, http: requests.Session) -> None:
    resp = http.get(f"{api_server}/api/health", timeout=5)
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert body["tables_count"] == 9

    schema_resp = http.get(f"{api_server}/api/meta/schema", timeout=5)
    assert schema_resp.status_code == 200
    tables = schema_resp.json()["tables"]
    assert len(tables) == 9
    table_names = {t["name"] for t in tables}
    assert {"orders", "customers", "order_items", "products", "sellers"}.issubset(table_names)
    for t in tables:
        assert t["row_count"] > 0
        assert len(t["columns"]) > 0

    filters_resp = http.get(f"{api_server}/api/meta/filters", timeout=5)
    assert filters_resp.status_code == 200
    f = filters_resp.json()
    assert len(f["order_statuses"]) >= 5
    assert len(f["customer_states"]) >= 20
    assert len(f["categories"]) >= 50
    assert len(f["rfm_segments"]) >= 5
    assert f["date_range"]["min_date"] < f["date_range"]["max_date"]


@pytest.mark.parametrize(
    ("path", "data_keys"),
    [
        ("/api/analytics/overview", ("kpis", "order_status_breakdown")),
        ("/api/analytics/sales-trends", ("series",)),
        (
            "/api/analytics/rfm?sample_limit=50",
            ("reference_date", "total_customers", "segments", "score_distribution", "scatter_points", "customer_preview"),
        ),
        ("/api/analytics/top-products?limit=10", ("top_products", "top_categories")),
        ("/api/analytics/sellers?page=1&page_size=10", ("leaderboard", "state_summary")),
        (
            "/api/analytics/repeat-purchase",
            ("summary", "order_count_distribution", "monthly_new_vs_returning"),
        ),
    ],
)
def test_analytics_endpoints_envelope_and_data(
    api_server: str, http: requests.Session, path: str, data_keys: tuple[str, ...]
) -> None:
    resp = http.get(f"{api_server}{path}", timeout=15)
    assert resp.status_code == 200, f"{path} failed: {resp.text}"
    payload = resp.json()

    assert isinstance(payload.get("sql"), str) and len(payload["sql"].strip()) > 0
    assert isinstance(payload.get("execution_ms"), (int, float))
    assert payload["execution_ms"] >= 0

    data = payload.get("data")
    assert isinstance(data, dict)
    for key in data_keys:
        assert key in data, f"Missing '{key}' in {path} response"
        assert data[key] is not None


def test_analytics_filters(api_server: str, http: requests.Session) -> None:
    r1 = http.get(f"{api_server}/api/analytics/sales-trends?state=SP", timeout=10)
    assert r1.status_code == 200
    assert len(r1.json()["data"]["series"]) > 0

    r2 = http.get(f"{api_server}/api/analytics/overview?start_date=2017-01-01&end_date=2017-12-31", timeout=10)
    assert r2.status_code == 200
    kpis = r2.json()["data"]["kpis"]
    assert 0 < kpis["total_orders"] < 99441


def test_list_pagination_and_search(api_server: str, http: requests.Session) -> None:
    orders_resp = http.get(f"{api_server}/api/orders?page=1&page_size=5&status=delivered", timeout=10)
    assert orders_resp.status_code == 200
    odata = orders_resp.json()
    assert len(odata["items"]) == 5
    assert odata["page"] == 1
    assert odata["page_size"] == 5
    assert odata["total"] > 90000
    assert all(item["order_status"] == "delivered" for item in odata["items"])

    cust_resp = http.get(f"{api_server}/api/customers?page=1&page_size=5&state=SP", timeout=10)
    assert cust_resp.status_code == 200
    cdata = cust_resp.json()
    assert len(cdata["items"]) == 5
    assert cdata["total"] > 30000
    assert all(item["customer_state"] == "SP" for item in cdata["items"])


def test_customer_crud_lifecycle(api_server: str, http: requests.Session) -> None:
    cid = f"test-cust-{uuid.uuid4().hex[:12]}"
    cuid = f"test-uniq-{uuid.uuid4().hex[:12]}"
    try:
        create_resp = http.post(
            f"{api_server}/api/customers",
            json={
                "customer_id": cid,
                "customer_unique_id": cuid,
                "customer_zip_code_prefix": "01310",
                "customer_city": "sao paulo",
                "customer_state": "SP",
            },
            timeout=5,
        )
        assert create_resp.status_code == 201, create_resp.text
        created = create_resp.json()["customer"]
        assert created["customer_id"] == cid

        get_resp = http.get(f"{api_server}/api/customers/{cid}", timeout=10)
        assert get_resp.status_code == 200
        assert get_resp.json()["customer"]["customer_city"] == "sao paulo"

        put_resp = http.put(
            f"{api_server}/api/customers/{cid}",
            json={
                "customer_zip_code_prefix": "20040",
                "customer_city": "rio de janeiro",
                "customer_state": "RJ",
            },
            timeout=5,
        )
        assert put_resp.status_code == 200, put_resp.text
        updated = put_resp.json()["customer"]
        assert updated["customer_city"] == "rio de janeiro"
        assert updated["customer_state"] == "RJ"

        del_resp = http.delete(f"{api_server}/api/customers/{cid}", timeout=5)
        assert del_resp.status_code == 200
        assert del_resp.json()["deleted"] is True

        assert http.get(f"{api_server}/api/customers/{cid}", timeout=5).status_code == 404
    finally:
        http.delete(f"{api_server}/api/customers/{cid}?cascade=true", timeout=5)


def test_order_crud_lifecycle_and_fk_conflict(
    api_server: str, http: requests.Session, sample_refs: dict[str, str]
) -> None:
    cid = f"test-ord-cust-{uuid.uuid4().hex[:10]}"
    oid = f"test-ord-{uuid.uuid4().hex[:12]}"
    try:
        c_resp = http.post(
            f"{api_server}/api/customers",
            json={
                "customer_id": cid,
                "customer_unique_id": f"uniq-{cid}",
                "customer_zip_code_prefix": "01310",
                "customer_city": "sao paulo",
                "customer_state": "SP",
            },
            timeout=5,
        )
        assert c_resp.status_code == 201

        o_resp = http.post(
            f"{api_server}/api/orders",
            json={
                "order_id": oid,
                "customer_id": cid,
                "order_status": "created",
                "order_purchase_timestamp": "2026-11-22 10:00:00",
                "order_estimated_delivery_date": "2026-11-30 00:00:00",
                "items": [
                    {
                        "product_id": sample_refs["product_id"],
                        "seller_id": sample_refs["seller_id"],
                        "shipping_limit_date": "2026-11-25 10:00:00",
                        "price": 49.90,
                        "freight_value": 12.00,
                    }
                ],
                "payment": {
                    "payment_type": "credit_card",
                    "payment_installments": 1,
                    "payment_value": 61.90,
                },
            },
            timeout=5,
        )
        assert o_resp.status_code == 201, o_resp.text
        created_order = o_resp.json()
        assert created_order["order"]["order_id"] == oid
        assert len(created_order["items"]) == 1
        assert len(created_order["payments"]) == 1

        get_resp = http.get(f"{api_server}/api/orders/{oid}", timeout=5)
        assert get_resp.status_code == 200
        assert get_resp.json()["order"]["order_status"] == "created"

        put_resp = http.put(
            f"{api_server}/api/orders/{oid}",
            json={
                "order_status": "delivered",
                "order_delivered_customer_date": "2026-11-25 16:30:00",
            },
            timeout=5,
        )
        assert put_resp.status_code == 200, put_resp.text
        assert put_resp.json()["order"]["order_status"] == "delivered"

        # Referential integrity: deleting customer with existing order without cascade -> 409
        conflict_resp = http.delete(f"{api_server}/api/customers/{cid}", timeout=5)
        assert conflict_resp.status_code == 409

        del_resp = http.delete(f"{api_server}/api/orders/{oid}", timeout=5)
        assert del_resp.status_code == 200
        ddata = del_resp.json()
        assert ddata["deleted"] is True
        assert ddata["deleted_counts"]["orders"] == 1
        assert ddata["deleted_counts"]["order_items"] == 1
        assert ddata["deleted_counts"]["order_payments"] == 1

        assert http.get(f"{api_server}/api/orders/{oid}", timeout=5).status_code == 404
    finally:
        http.delete(f"{api_server}/api/orders/{oid}", timeout=5)
        http.delete(f"{api_server}/api/customers/{cid}?cascade=true", timeout=5)


def test_error_handling_404_and_validation(api_server: str, http: requests.Session) -> None:
    assert http.get(f"{api_server}/api/orders/nonexistent-order-id-999", timeout=5).status_code == 404
    assert http.get(f"{api_server}/api/customers/nonexistent-customer-id-999", timeout=5).status_code == 404

    bad_cust = http.post(
        f"{api_server}/api/customers",
        json={
            "customer_zip_code_prefix": "01310",
            "customer_city": "sao paulo",
            "customer_state": "INVALID",
        },
        timeout=5,
    )
    assert bad_cust.status_code in (400, 422)

    bad_order = http.post(
        f"{api_server}/api/orders",
        json={
            "customer_id": "nonexistent-customer-xyz",
            "order_status": "created",
            "order_purchase_timestamp": "2026-11-22 10:00:00",
        },
        timeout=5,
    )
    assert bad_order.status_code in (400, 404, 422)
