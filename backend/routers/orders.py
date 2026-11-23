"""Order Administration CRUD endpoints."""

from __future__ import annotations

import sqlite3
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException, Query, status

from db import build_pagination, get_db, rows_to_dicts
from schemas import OrderCreate, OrderUpdate

router = APIRouter(prefix="/api/orders", tags=["orders"])


def _fetch_order_detail(conn: sqlite3.Connection, order_id: str) -> Optional[dict]:
    """Fetch full relational order detail or return None if not found."""
    order_row = conn.execute(
        "SELECT * FROM orders WHERE order_id = ?;",
        (order_id,),
    ).fetchone()
    if not order_row:
        return None

    customer_row = conn.execute(
        "SELECT * FROM customers WHERE customer_id = ?;",
        (order_row["customer_id"],),
    ).fetchone()

    items_rows = conn.execute(
        """
        SELECT
            oi.order_item_id,
            oi.product_id,
            COALESCE(pc.category_name_english, p.product_category_name) AS product_category_name,
            oi.seller_id,
            s.seller_city,
            s.seller_state,
            oi.shipping_limit_date,
            oi.price,
            oi.freight_value
        FROM order_items oi
        LEFT JOIN products p ON oi.product_id = p.product_id
        LEFT JOIN product_categories pc ON p.product_category_name = pc.category_name
        LEFT JOIN sellers s ON oi.seller_id = s.seller_id
        WHERE oi.order_id = ?
        ORDER BY oi.order_item_id ASC;
        """,
        (order_id,),
    ).fetchall()

    payments_rows = conn.execute(
        """
        SELECT payment_sequential, payment_type, payment_installments, payment_value
        FROM order_payments
        WHERE order_id = ?
        ORDER BY payment_sequential ASC;
        """,
        (order_id,),
    ).fetchall()

    reviews_rows = conn.execute(
        """
        SELECT
            review_id,
            review_score,
            review_comment_title,
            review_comment_message,
            review_creation_date,
            review_answer_timestamp
        FROM order_reviews
        WHERE order_id = ?
        ORDER BY review_creation_date DESC;
        """,
        (order_id,),
    ).fetchall()

    return {
        "order": dict(order_row),
        "customer": dict(customer_row) if customer_row else None,
        "items": rows_to_dicts(items_rows),
        "payments": rows_to_dicts(payments_rows),
        "reviews": rows_to_dicts(reviews_rows),
    }


@router.get("")
def list_orders(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    state: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    sort_by: str = Query(
        "order_purchase_timestamp",
        pattern="^(order_purchase_timestamp|total_payment|order_status)$",
    ),
    sort_dir: str = Query("desc", pattern="^(asc|desc)$"),
) -> dict:
    """List orders with pagination, search, filtering, and sorting."""
    clauses: list[str] = []
    params: list = []

    if search:
        clauses.append("(o.order_id LIKE ? OR o.customer_id LIKE ?)")
        like = f"%{search}%"
        params.extend([like, like])
    if status_filter:
        clauses.append("o.order_status = ?")
        params.append(status_filter)
    if state:
        clauses.append("c.customer_state = ?")
        params.append(state)
    if date_from:
        clauses.append("SUBSTR(o.order_purchase_timestamp, 1, 10) >= ?")
        params.append(date_from)
    if date_to:
        clauses.append("SUBSTR(o.order_purchase_timestamp, 1, 10) <= ?")
        params.append(date_to)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    sort_col_map = {
        "order_purchase_timestamp": "o.order_purchase_timestamp",
        "total_payment": "total_payment",
        "order_status": "o.order_status",
    }
    sort_col = sort_col_map[sort_by]
    direction = "ASC" if sort_dir.lower() == "asc" else "DESC"
    offset = (page - 1) * page_size

    count_sql = f"""
    SELECT COUNT(*)
    FROM orders o
    JOIN customers c ON o.customer_id = c.customer_id
    {where_sql};
    """

    list_sql = f"""
    WITH page_orders AS (
        SELECT
            o.order_id,
            o.customer_id,
            c.customer_city,
            c.customer_state,
            o.order_status,
            o.order_purchase_timestamp,
            o.order_delivered_customer_date,
            o.order_estimated_delivery_date,
            COALESCE(pay.total_payment, 0) AS total_payment
        FROM orders o
        JOIN customers c ON o.customer_id = c.customer_id
        LEFT JOIN (
            SELECT order_id, ROUND(SUM(payment_value), 2) AS total_payment
            FROM order_payments
            GROUP BY order_id
        ) pay ON o.order_id = pay.order_id
        {where_sql}
        ORDER BY {sort_col} {direction} NULLS LAST
        LIMIT ? OFFSET ?
    )
    SELECT
        po.*,
        COALESCE(ic.item_count, 0) AS item_count,
        rv.review_score
    FROM page_orders po
    LEFT JOIN (
        SELECT order_id, COUNT(*) AS item_count
        FROM order_items
        GROUP BY order_id
    ) ic ON po.order_id = ic.order_id
    LEFT JOIN (
        SELECT order_id, ROUND(AVG(review_score), 1) AS review_score
        FROM order_reviews
        GROUP BY order_id
    ) rv ON po.order_id = rv.order_id
    ORDER BY {sort_col.replace('o.', 'po.')} {direction} NULLS LAST;
    """

    with get_db(readonly=True) as conn:
        total = conn.execute(count_sql, params).fetchone()[0]
        rows = conn.execute(list_sql, [*params, page_size, offset]).fetchall()

    return {
        "items": rows_to_dicts(rows),
        **build_pagination(total, page, page_size),
    }


@router.get("/{order_id}")
def get_order(order_id: str) -> dict:
    """Get full relational detail for an order."""
    with get_db(readonly=True) as conn:
        detail = _fetch_order_detail(conn, order_id)
    if not detail:
        raise HTTPException(status_code=404, detail=f"Order '{order_id}' not found")
    return detail


@router.post("", status_code=status.HTTP_201_CREATED)
def create_order(payload: OrderCreate) -> dict:
    """Create a new order with optional items and payment in a single transaction."""
    order_id = payload.order_id or uuid.uuid4().hex
    now_ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    purchase_ts = payload.order_purchase_timestamp or now_ts

    with get_db() as conn:
        if conn.execute("SELECT 1 FROM orders WHERE order_id = ?;", (order_id,)).fetchone():
            raise HTTPException(status_code=409, detail=f"Order '{order_id}' already exists")

        if not conn.execute(
            "SELECT 1 FROM customers WHERE customer_id = ?;", (payload.customer_id,)
        ).fetchone():
            raise HTTPException(
                status_code=400,
                detail=f"Invalid customer_id '{payload.customer_id}': customer does not exist",
            )

        for idx, item in enumerate(payload.items, start=1):
            if not conn.execute(
                "SELECT 1 FROM products WHERE product_id = ?;", (item.product_id,)
            ).fetchone():
                raise HTTPException(
                    status_code=400,
                    detail=f"Item {idx}: invalid product_id '{item.product_id}'",
                )
            if not conn.execute(
                "SELECT 1 FROM sellers WHERE seller_id = ?;", (item.seller_id,)
            ).fetchone():
                raise HTTPException(
                    status_code=400,
                    detail=f"Item {idx}: invalid seller_id '{item.seller_id}'",
                )

        try:
            conn.execute(
                """
                INSERT INTO orders (
                    order_id,
                    customer_id,
                    order_status,
                    order_purchase_timestamp,
                    order_approved_at,
                    order_delivered_carrier_date,
                    order_delivered_customer_date,
                    order_estimated_delivery_date
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    order_id,
                    payload.customer_id,
                    payload.order_status,
                    purchase_ts,
                    payload.order_approved_at,
                    payload.order_delivered_carrier_date,
                    payload.order_delivered_customer_date,
                    payload.order_estimated_delivery_date,
                ),
            )

            for idx, item in enumerate(payload.items, start=1):
                conn.execute(
                    """
                    INSERT INTO order_items (
                        order_id,
                        order_item_id,
                        product_id,
                        seller_id,
                        shipping_limit_date,
                        price,
                        freight_value
                    ) VALUES (?, ?, ?, ?, ?, ?, ?);
                    """,
                    (
                        order_id,
                        idx,
                        item.product_id,
                        item.seller_id,
                        item.shipping_limit_date or purchase_ts,
                        item.price,
                        item.freight_value,
                    ),
                )

            if payload.payment is not None:
                conn.execute(
                    """
                    INSERT INTO order_payments (
                        order_id,
                        payment_sequential,
                        payment_type,
                        payment_installments,
                        payment_value
                    ) VALUES (?, 1, ?, ?, ?);
                    """,
                    (
                        order_id,
                        payload.payment.payment_type,
                        payload.payment.payment_installments,
                        payload.payment.payment_value,
                    ),
                )

            conn.commit()
        except sqlite3.IntegrityError as exc:
            conn.rollback()
            raise HTTPException(status_code=400, detail=f"Database integrity error: {exc}") from exc

        detail = _fetch_order_detail(conn, order_id)
        return detail  # type: ignore[return-value]


@router.put("/{order_id}")
def update_order(order_id: str, payload: OrderUpdate) -> dict:
    """Update mutable fields on an existing order."""
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update")

    set_clause = ", ".join(f"{col} = ?" for col in updates.keys())
    values = list(updates.values()) + [order_id]

    with get_db() as conn:
        existing = conn.execute(
            "SELECT 1 FROM orders WHERE order_id = ?;", (order_id,)
        ).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail=f"Order '{order_id}' not found")

        conn.execute(f"UPDATE orders SET {set_clause} WHERE order_id = ?;", values)
        conn.commit()
        detail = _fetch_order_detail(conn, order_id)
        return detail  # type: ignore[return-value]


@router.delete("/{order_id}")
def delete_order(order_id: str) -> dict:
    """Transactionally delete an order and its dependent items, payments, and reviews."""
    with get_db() as conn:
        existing = conn.execute(
            "SELECT 1 FROM orders WHERE order_id = ?;", (order_id,)
        ).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail=f"Order '{order_id}' not found")

        try:
            items_del = conn.execute(
                "DELETE FROM order_items WHERE order_id = ?;", (order_id,)
            ).rowcount
            pay_del = conn.execute(
                "DELETE FROM order_payments WHERE order_id = ?;", (order_id,)
            ).rowcount
            rev_del = conn.execute(
                "DELETE FROM order_reviews WHERE order_id = ?;", (order_id,)
            ).rowcount
            ord_del = conn.execute(
                "DELETE FROM orders WHERE order_id = ?;", (order_id,)
            ).rowcount
            conn.commit()
        except sqlite3.IntegrityError as exc:
            conn.rollback()
            raise HTTPException(status_code=409, detail=f"Cannot delete order: {exc}") from exc

    return {
        "deleted": True,
        "order_id": order_id,
        "deleted_counts": {
            "order_items": items_del,
            "order_payments": pay_del,
            "order_reviews": rev_del,
            "orders": ord_del,
        },
    }
