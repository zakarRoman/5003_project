"""Customer Administration CRUD endpoints."""

from __future__ import annotations

import sqlite3
import uuid
from typing import Optional

from fastapi import APIRouter, HTTPException, Query, status

from db import build_pagination, get_db, rows_to_dicts
from routers.analytics import RFM_SEGMENT_SQL_CASE
from schemas import CustomerCreate, CustomerUpdate

router = APIRouter(prefix="/api/customers", tags=["customers"])


def _rfm_cte() -> str:
    return f"""
    WITH max_date AS (
        SELECT MAX(order_purchase_timestamp) AS ref_ts
        FROM orders
        WHERE order_status = 'delivered' AND order_purchase_timestamp IS NOT NULL
    ),
    customer_orders_rfm AS (
        SELECT
            c.customer_unique_id,
            CAST(
                JULIANDAY((SELECT ref_ts FROM max_date)) - JULIANDAY(MAX(o.order_purchase_timestamp))
                AS INTEGER
            ) AS recency_days,
            COUNT(DISTINCT o.order_id) AS frequency,
            ROUND(COALESCE(SUM(op.payment_value), 0), 2) AS monetary
        FROM customers c
        JOIN orders o ON c.customer_id = o.customer_id
        LEFT JOIN order_payments op ON o.order_id = op.order_id
        WHERE o.order_status = 'delivered'
          AND o.order_purchase_timestamp IS NOT NULL
        GROUP BY c.customer_unique_id
    ),
    scored_rfm AS (
        SELECT
            customer_unique_id,
            recency_days,
            frequency,
            monetary,
            NTILE(5) OVER (ORDER BY recency_days DESC) AS r_score,
            NTILE(5) OVER (ORDER BY frequency ASC, monetary ASC) AS f_score,
            NTILE(5) OVER (ORDER BY monetary ASC) AS m_score
        FROM customer_orders_rfm
    ),
    segmented_rfm AS (
        SELECT
            customer_unique_id,
            recency_days,
            frequency,
            monetary,
            r_score,
            f_score,
            m_score,
            {RFM_SEGMENT_SQL_CASE} AS segment
        FROM scored_rfm
    )
    """


@router.get("")
def list_customers(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    rfm_segment: Optional[str] = Query(None),
    sort_by: str = Query(
        "total_spent",
        pattern="^(customer_city|customer_state|order_count|total_spent)$",
    ),
    sort_dir: str = Query("desc", pattern="^(asc|desc)$"),
) -> dict:
    """List customers with pagination, search, state/RFM filtering, and sorting."""
    clauses: list[str] = []
    params: list = []

    if search:
        clauses.append(
            "(c.customer_id LIKE ? OR c.customer_unique_id LIKE ? OR LOWER(c.customer_city) LIKE LOWER(?))"
        )
        like = f"%{search}%"
        params.extend([like, like, like])
    if state:
        clauses.append("c.customer_state = ?")
        params.append(state)

    direction = "ASC" if sort_dir.lower() == "asc" else "DESC"
    offset = (page - 1) * page_size

    sort_col_map = {
        "customer_city": "c.customer_city",
        "customer_state": "c.customer_state",
        "order_count": "order_count",
        "total_spent": "total_spent",
    }
    sort_col = sort_col_map[sort_by]

    if rfm_segment:
        clauses.append("sr.segment = ?")
        params.append(rfm_segment)
        where_sql = f"WHERE {' AND '.join(clauses)}"
        rfm_prefix = _rfm_cte()
        count_sql = f"""
        {rfm_prefix}
        SELECT COUNT(*)
        FROM customers c
        JOIN segmented_rfm sr ON c.customer_unique_id = sr.customer_unique_id
        {where_sql};
        """
        list_sql = f"""
        {rfm_prefix},
        cust_spend AS (
            SELECT
                o.customer_id,
                COUNT(DISTINCT o.order_id) AS order_count,
                ROUND(COALESCE(SUM(op.payment_value), 0), 2) AS total_spent
            FROM orders o
            LEFT JOIN order_payments op ON o.order_id = op.order_id
            GROUP BY o.customer_id
        )
        SELECT
            c.customer_id,
            c.customer_unique_id,
            c.customer_zip_code_prefix,
            c.customer_city,
            c.customer_state,
            COALESCE(cs.order_count, 0) AS order_count,
            COALESCE(cs.total_spent, 0.0) AS total_spent,
            sr.segment AS rfm_segment
        FROM customers c
        JOIN segmented_rfm sr ON c.customer_unique_id = sr.customer_unique_id
        LEFT JOIN cust_spend cs ON c.customer_id = cs.customer_id
        {where_sql}
        ORDER BY {sort_col} {direction} NULLS LAST
        LIMIT ? OFFSET ?;
        """
    else:
        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        count_sql = f"SELECT COUNT(*) FROM customers c {where_sql};"

        if sort_by in ("customer_city", "customer_state"):
            list_sql = f"""
            WITH page_custs AS (
                SELECT
                    c.customer_id,
                    c.customer_unique_id,
                    c.customer_zip_code_prefix,
                    c.customer_city,
                    c.customer_state
                FROM customers c
                {where_sql}
                ORDER BY {sort_col} {direction} NULLS LAST
                LIMIT ? OFFSET ?
            )
            SELECT
                pc.*,
                COUNT(DISTINCT o.order_id) AS order_count,
                ROUND(COALESCE(SUM(op.payment_value), 0), 2) AS total_spent,
                NULL AS rfm_segment
            FROM page_custs pc
            LEFT JOIN orders o ON pc.customer_id = o.customer_id
            LEFT JOIN order_payments op ON o.order_id = op.order_id
            GROUP BY pc.customer_id
            ORDER BY {sort_col.replace('c.', 'pc.')} {direction} NULLS LAST;
            """
        else:
            list_sql = f"""
            WITH cust_spend AS (
                SELECT
                    o.customer_id,
                    COUNT(DISTINCT o.order_id) AS order_count,
                    ROUND(COALESCE(SUM(op.payment_value), 0), 2) AS total_spent
                FROM orders o
                LEFT JOIN order_payments op ON o.order_id = op.order_id
                GROUP BY o.customer_id
            )
            SELECT
                c.customer_id,
                c.customer_unique_id,
                c.customer_zip_code_prefix,
                c.customer_city,
                c.customer_state,
                COALESCE(cs.order_count, 0) AS order_count,
                COALESCE(cs.total_spent, 0.0) AS total_spent,
                NULL AS rfm_segment
            FROM customers c
            LEFT JOIN cust_spend cs ON c.customer_id = cs.customer_id
            {where_sql}
            ORDER BY {sort_col} {direction} NULLS LAST
            LIMIT ? OFFSET ?;
            """

    with get_db(readonly=True) as conn:
        total = conn.execute(count_sql, params).fetchone()[0]
        rows = conn.execute(list_sql, [*params, page_size, offset]).fetchall()

    return {
        "items": rows_to_dicts(rows),
        **build_pagination(total, page, page_size),
    }


@router.get("/{customer_id}")
def get_customer(customer_id: str) -> dict:
    """Get customer profile, order history, and RFM metrics."""
    with get_db(readonly=True) as conn:
        cust_row = conn.execute(
            "SELECT * FROM customers WHERE customer_id = ?;",
            (customer_id,),
        ).fetchone()
        if not cust_row:
            raise HTTPException(status_code=404, detail=f"Customer '{customer_id}' not found")

        orders_rows = conn.execute(
            """
            SELECT
                o.order_id,
                o.order_status,
                o.order_purchase_timestamp,
                ROUND(COALESCE(SUM(op.payment_value), 0), 2) AS total_payment,
                (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.order_id) AS item_count
            FROM orders o
            LEFT JOIN order_payments op ON o.order_id = op.order_id
            WHERE o.customer_id = ?
            GROUP BY o.order_id
            ORDER BY o.order_purchase_timestamp DESC;
            """,
            (customer_id,),
        ).fetchall()

        rfm_row = conn.execute(
            f"""
            {_rfm_cte()}
            SELECT recency_days, frequency, monetary, r_score, f_score, m_score, segment
            FROM segmented_rfm
            WHERE customer_unique_id = ?;
            """,
            (cust_row["customer_unique_id"],),
        ).fetchone()

    return {
        "customer": dict(cust_row),
        "rfm": dict(rfm_row) if rfm_row else None,
        "orders": rows_to_dicts(orders_rows),
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_customer(payload: CustomerCreate) -> dict:
    """Create a new customer record."""
    customer_id = payload.customer_id or uuid.uuid4().hex
    customer_unique_id = payload.customer_unique_id or uuid.uuid4().hex

    with get_db() as conn:
        if conn.execute(
            "SELECT 1 FROM customers WHERE customer_id = ?;", (customer_id,)
        ).fetchone():
            raise HTTPException(
                status_code=409, detail=f"Customer '{customer_id}' already exists"
            )

        try:
            conn.execute(
                """
                INSERT INTO customers (
                    customer_id,
                    customer_unique_id,
                    customer_zip_code_prefix,
                    customer_city,
                    customer_state
                ) VALUES (?, ?, ?, ?, ?);
                """,
                (
                    customer_id,
                    customer_unique_id,
                    payload.customer_zip_code_prefix,
                    payload.customer_city.strip().lower(),
                    payload.customer_state.strip().upper(),
                ),
            )
            conn.commit()
        except sqlite3.IntegrityError as exc:
            conn.rollback()
            raise HTTPException(status_code=400, detail=f"Database integrity error: {exc}") from exc

        row = conn.execute(
            "SELECT * FROM customers WHERE customer_id = ?;", (customer_id,)
        ).fetchone()
        return {"customer": dict(row)}


@router.put("/{customer_id}")
def update_customer(customer_id: str, payload: CustomerUpdate) -> dict:
    """Update customer location fields."""
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update")

    if "customer_city" in updates and updates["customer_city"] is not None:
        updates["customer_city"] = updates["customer_city"].strip().lower()
    if "customer_state" in updates and updates["customer_state"] is not None:
        updates["customer_state"] = updates["customer_state"].strip().upper()

    set_clause = ", ".join(f"{col} = ?" for col in updates.keys())
    values = list(updates.values()) + [customer_id]

    with get_db() as conn:
        if not conn.execute(
            "SELECT 1 FROM customers WHERE customer_id = ?;", (customer_id,)
        ).fetchone():
            raise HTTPException(status_code=404, detail=f"Customer '{customer_id}' not found")

        conn.execute(f"UPDATE customers SET {set_clause} WHERE customer_id = ?;", values)
        conn.commit()
        row = conn.execute(
            "SELECT * FROM customers WHERE customer_id = ?;", (customer_id,)
        ).fetchone()
        return {"customer": dict(row)}


@router.delete("/{customer_id}")
def delete_customer(
    customer_id: str,
    cascade: bool = Query(False),
) -> dict:
    """Delete a customer safely (409 if orders exist unless cascade=true)."""
    with get_db() as conn:
        if not conn.execute(
            "SELECT 1 FROM customers WHERE customer_id = ?;", (customer_id,)
        ).fetchone():
            raise HTTPException(status_code=404, detail=f"Customer '{customer_id}' not found")

        order_rows = conn.execute(
            "SELECT order_id FROM orders WHERE customer_id = ?;", (customer_id,)
        ).fetchall()
        order_ids = [r["order_id"] for r in order_rows]

        if order_ids and not cascade:
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Cannot delete customer with {len(order_ids)} existing order(s). "
                    "Pass ?cascade=true to force delete."
                ),
            )

        try:
            if order_ids and cascade:
                placeholders = ",".join("?" for _ in order_ids)
                conn.execute(
                    f"DELETE FROM order_items WHERE order_id IN ({placeholders});",
                    order_ids,
                )
                conn.execute(
                    f"DELETE FROM order_payments WHERE order_id IN ({placeholders});",
                    order_ids,
                )
                conn.execute(
                    f"DELETE FROM order_reviews WHERE order_id IN ({placeholders});",
                    order_ids,
                )
                conn.execute(
                    f"DELETE FROM orders WHERE order_id IN ({placeholders});",
                    order_ids,
                )

            conn.execute("DELETE FROM customers WHERE customer_id = ?;", (customer_id,))
            conn.commit()
        except sqlite3.IntegrityError as exc:
            conn.rollback()
            raise HTTPException(status_code=409, detail=f"Cannot delete customer: {exc}") from exc

    return {
        "deleted": True,
        "customer_id": customer_id,
        "cascade_deleted_orders": len(order_ids) if cascade else 0,
    }
