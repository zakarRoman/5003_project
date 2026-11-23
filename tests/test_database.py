"""Database schema, integrity, and SQL analytics verification suite."""

from __future__ import annotations

import sqlite3
from pathlib import Path

import pytest

from db.queries import load_queries, run_query

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DB_PATH = PROJECT_ROOT / "db" / "olist.db"
QUERIES_PATH = PROJECT_ROOT / "db" / "analytics_queries.sql"

EXPECTED_TABLE_COUNTS = {
    "product_categories": 73,
    "geolocation": 19015,
    "customers": 99441,
    "sellers": 3095,
    "products": 32951,
    "orders": 99441,
    "order_items": 112650,
    "order_payments": 103886,
    "order_reviews": 99224,
}

EXPECTED_QUERIES = [
    "executive_kpis",
    "sales_trends_monthly",
    "order_status_breakdown",
    "rfm_segmentation",
    "top_categories",
    "top_products",
    "seller_performance",
    "repeat_purchase_distribution",
    "monthly_new_vs_returning",
]


@pytest.fixture(scope="module")
def db_conn() -> sqlite3.Connection:
    assert DB_PATH.exists(), f"Database file missing: {DB_PATH}"
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON;")
    yield conn
    conn.close()


@pytest.fixture(scope="module")
def queries() -> dict[str, str]:
    assert QUERIES_PATH.exists(), f"SQL queries file missing: {QUERIES_PATH}"
    qmap = load_queries(QUERIES_PATH)
    return qmap


def test_all_tables_exist_with_expected_row_counts(db_conn: sqlite3.Connection) -> None:
    existing = {
        row[0]
        for row in db_conn.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%';"
        ).fetchall()
    }
    assert set(EXPECTED_TABLE_COUNTS.keys()).issubset(existing), (
        f"Missing tables: {set(EXPECTED_TABLE_COUNTS.keys()) - existing}"
    )

    for table, expected_count in EXPECTED_TABLE_COUNTS.items():
        actual_count = db_conn.execute(f"SELECT COUNT(*) FROM {table};").fetchone()[0]
        assert actual_count == expected_count, (
            f"Table {table}: expected {expected_count} rows, got {actual_count}"
        )


def test_database_integrity_and_foreign_keys(db_conn: sqlite3.Connection) -> None:
    integrity = db_conn.execute("PRAGMA integrity_check;").fetchall()
    assert integrity == [("ok",)], f"PRAGMA integrity_check failed: {integrity}"

    fk_violations = db_conn.execute("PRAGMA foreign_key_check;").fetchall()
    assert fk_violations == [], f"PRAGMA foreign_key_check returned violations: {fk_violations}"


def test_all_expected_analytics_queries_present_and_non_empty(
    db_conn: sqlite3.Connection, queries: dict[str, str]
) -> None:
    for name in EXPECTED_QUERIES:
        assert name in queries, f"Missing query '{name}' in {QUERIES_PATH}"
        rows, elapsed_ms, sql = run_query(db_conn, name, queries)
        assert len(sql) > 0
        assert len(rows) > 0, f"Query '{name}' returned 0 rows"
        assert elapsed_ms < 5000.0, f"Query '{name}' took too long: {elapsed_ms} ms"


def test_executive_kpis_and_status_breakdown_consistency(
    db_conn: sqlite3.Connection, queries: dict[str, str]
) -> None:
    kpis_rows, _, _ = run_query(db_conn, "executive_kpis", queries)
    assert len(kpis_rows) == 1
    kpis = kpis_rows[0]

    assert kpis["total_orders"] == 99441
    assert kpis["delivered_orders"] > 90000
    assert kpis["unique_customers"] > 90000
    assert kpis["gmv"] > 0
    assert kpis["aov"] > 0
    assert 0 < kpis["repeat_purchase_rate_pct"] < 100
    assert 1.0 <= kpis["avg_review_score"] <= 5.0

    # Cross-check order_status_breakdown against executive_kpis
    status_rows, _, _ = run_query(db_conn, "order_status_breakdown", queries)
    total_from_status = sum(r["order_count"] for r in status_rows)
    assert total_from_status == kpis["total_orders"]
    pct_sum = sum(r["pct_of_total"] for r in status_rows)
    assert abs(pct_sum - 100.0) < 0.2

    delivered_row = next(r for r in status_rows if r["order_status"] == "delivered")
    assert delivered_row["order_count"] == kpis["delivered_orders"]


def test_sales_trends_gmv_matches_executive_kpis(
    db_conn: sqlite3.Connection, queries: dict[str, str]
) -> None:
    kpis = run_query(db_conn, "executive_kpis", queries)[0][0]
    trends, _, _ = run_query(db_conn, "sales_trends_monthly", queries)

    months = [r["month"] for r in trends]
    assert months == sorted(months), "sales_trends_monthly must be ordered ascending by month"
    assert trends[0]["mom_growth_pct"] is None

    total_trend_gmv = sum(r["gmv"] for r in trends)
    assert abs(total_trend_gmv - kpis["gmv"]) < 0.5


def test_rfm_segmentation_consistency(
    db_conn: sqlite3.Connection, queries: dict[str, str]
) -> None:
    kpis = run_query(db_conn, "executive_kpis", queries)[0][0]
    rfm_rows, _, _ = run_query(db_conn, "rfm_segmentation", queries)

    expected_unique_with_items = db_conn.execute(
        """
        SELECT COUNT(DISTINCT c.customer_unique_id)
        FROM customers c
        JOIN orders o ON o.customer_id = c.customer_id
        JOIN order_items oi ON oi.order_id = o.order_id
        WHERE o.order_status NOT IN ('canceled', 'unavailable');
        """
    ).fetchone()[0]

    rfm_customer_sum = sum(r["customer_count"] for r in rfm_rows)
    assert rfm_customer_sum == expected_unique_with_items

    rfm_revenue_sum = sum(r["total_revenue"] for r in rfm_rows)
    assert abs(rfm_revenue_sum - kpis["gmv"]) < 1.0

    pct_sum = sum(r["pct_customers"] for r in rfm_rows)
    assert abs(pct_sum - 100.0) < 0.2


def test_repeat_purchase_and_new_vs_returning_consistency(
    db_conn: sqlite3.Connection, queries: dict[str, str]
) -> None:
    kpis = run_query(db_conn, "executive_kpis", queries)[0][0]

    # Manual repeat purchase rate check (all valid orders)
    manual_counts = db_conn.execute(
        """
        SELECT
            COUNT(*) AS total_cust,
            SUM(CASE WHEN cnt >= 2 THEN 1 ELSE 0 END) AS repeat_cust
        FROM (
            SELECT c.customer_unique_id, COUNT(DISTINCT o.order_id) AS cnt
            FROM customers c
            JOIN orders o ON o.customer_id = c.customer_id
            WHERE o.order_status NOT IN ('canceled', 'unavailable')
            GROUP BY c.customer_unique_id
        );
        """
    ).fetchone()
    manual_total, manual_repeat = manual_counts
    assert manual_total == kpis["unique_customers"]
    manual_rate = round(100.0 * manual_repeat / manual_total, 2)
    assert abs(manual_rate - kpis["repeat_purchase_rate_pct"]) < 0.02

    # Repeat purchase distribution buckets
    dist_rows, _, _ = run_query(db_conn, "repeat_purchase_distribution", queries)
    assert [r["frequency_bucket"] for r in dist_rows] == ["1 order", "2 orders", "3+ orders"]
    dist_total_customers = sum(r["customer_count"] for r in dist_rows)
    rfm_total_customers = sum(
        r["customer_count"] for r in run_query(db_conn, "rfm_segmentation", queries)[0]
    )
    assert dist_total_customers == rfm_total_customers

    # Monthly new vs returning
    m_rows, _, _ = run_query(db_conn, "monthly_new_vs_returning", queries)
    for r in m_rows:
        assert r["new_customers"] + r["returning_customers"] == r["total_customers"]
    assert sum(r["new_customers"] for r in m_rows) == kpis["unique_customers"]


def test_products_categories_and_sellers_consistency(
    db_conn: sqlite3.Connection, queries: dict[str, str]
) -> None:
    valid_item_totals = db_conn.execute(
        """
        SELECT COUNT(*), ROUND(SUM(oi.price), 2)
        FROM order_items oi
        JOIN orders o ON o.order_id = oi.order_id
        WHERE o.order_status NOT IN ('canceled', 'unavailable');
        """
    ).fetchone()
    total_units, total_price_rev = valid_item_totals

    cat_rows, _, _ = run_query(db_conn, "top_categories", queries)
    assert sum(r["units_sold"] for r in cat_rows) == total_units
    assert abs(sum(r["revenue"] for r in cat_rows) - total_price_rev) < 1.0

    prod_rows, _, _ = run_query(db_conn, "top_products", queries)
    assert len(prod_rows) == 50
    revs = [r["revenue"] for r in prod_rows]
    assert revs == sorted(revs, reverse=True)

    seller_rows, _, _ = run_query(db_conn, "seller_performance", queries)
    assert sum(r["items_sold"] for r in seller_rows) == total_units
    assert abs(sum(r["revenue"] for r in seller_rows) - total_price_rev) < 1.0
    for r in seller_rows:
        if r["on_time_delivery_rate_pct"] is not None:
            assert 0.0 <= r["on_time_delivery_rate_pct"] <= 100.0
