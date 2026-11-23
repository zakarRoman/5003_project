"""Health and metadata endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from db import get_db, get_db_path

router = APIRouter(prefix="/api", tags=["meta"])

RFM_SEGMENTS = [
    "Champions",
    "Loyal Customers",
    "Potential Loyalists",
    "Recent Customers",
    "At Risk",
    "Cant Lose Them",
    "Hibernating",
]


@router.get("/health")
def health_check() -> dict:
    """Verify database connectivity and table count."""
    db_path = get_db_path()
    if not db_path.exists():
        raise HTTPException(status_code=503, detail=f"Database not found at {db_path}")
    with get_db(readonly=True) as conn:
        count = conn.execute(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';"
        ).fetchone()[0]
    return {
        "status": "ok",
        "database": "connected",
        "db_path": str(db_path),
        "tables_count": count,
    }


@router.get("/meta/schema")
def get_schema() -> dict:
    """Return all tables, columns, primary keys, foreign keys, and row counts."""
    with get_db(readonly=True) as conn:
        table_rows = conn.execute(
            """
            SELECT name
            FROM sqlite_master
            WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
            ORDER BY name;
            """
        ).fetchall()

        tables = []
        for trow in table_rows:
            tname = trow["name"]
            # Safe identifier quoting for PRAGMA/COUNT on validated sqlite_master table names
            quoted = '"' + tname.replace('"', '""') + '"'
            row_count = conn.execute(f"SELECT COUNT(*) FROM {quoted};").fetchone()[0]
            col_rows = conn.execute(f"PRAGMA table_info({quoted});").fetchall()
            fk_rows = conn.execute(f"PRAGMA foreign_key_list({quoted});").fetchall()

            columns = [
                {
                    "name": c["name"],
                    "type": c["type"] or "TEXT",
                    "nullable": not bool(c["notnull"]),
                    "primary_key": bool(c["pk"]),
                    "default": c["dflt_value"],
                }
                for c in col_rows
            ]
            foreign_keys = [
                {
                    "from_column": fk["from"],
                    "to_table": fk["table"],
                    "to_column": fk["to"],
                }
                for fk in fk_rows
            ]
            tables.append(
                {
                    "name": tname,
                    "row_count": row_count,
                    "columns": columns,
                    "foreign_keys": foreign_keys,
                }
            )

    return {"tables": tables}


@router.get("/meta/filters")
def get_filters() -> dict:
    """Return distinct filter options for analytics and administration views."""
    with get_db(readonly=True) as conn:
        statuses = [
            r[0]
            for r in conn.execute(
                "SELECT DISTINCT order_status FROM orders WHERE order_status IS NOT NULL ORDER BY order_status;"
            ).fetchall()
        ]
        states = [
            r[0]
            for r in conn.execute(
                "SELECT DISTINCT customer_state FROM customers WHERE customer_state IS NOT NULL ORDER BY customer_state;"
            ).fetchall()
        ]
        categories = [
            r[0]
            for r in conn.execute(
                """
                SELECT DISTINCT COALESCE(pc.category_name_english, p.product_category_name) AS category
                FROM products p
                LEFT JOIN product_categories pc
                  ON p.product_category_name = pc.category_name
                WHERE COALESCE(pc.category_name_english, p.product_category_name) IS NOT NULL
                ORDER BY category;
                """
            ).fetchall()
        ]
        date_row = conn.execute(
            """
            SELECT
                SUBSTR(MIN(order_purchase_timestamp), 1, 10) AS min_date,
                SUBSTR(MAX(order_purchase_timestamp), 1, 10) AS max_date
            FROM orders
            WHERE order_purchase_timestamp IS NOT NULL;
            """
        ).fetchone()

    return {
        "order_statuses": statuses,
        "customer_states": states,
        "categories": categories,
        "rfm_segments": RFM_SEGMENTS,
        "date_range": {
            "min_date": date_row["min_date"] if date_row else None,
            "max_date": date_row["max_date"] if date_row else None,
        },
    }
