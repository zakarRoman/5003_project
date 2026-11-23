"""SQL-backed analytics endpoints returning data + SQL + execution_ms."""

from __future__ import annotations

from typing import Optional
from fastapi import APIRouter, Query

from db import build_pagination, execute_timed, get_db

router = APIRouter(prefix="/api/analytics", tags=["analytics"])

RFM_RECOMMENDATIONS = {
    "Champions": "Reward with VIP loyalty perks, early access to new launches, and referral incentives.",
    "Loyal Customers": "Upsell higher-margin categories and invite to subscription or membership programs.",
    "Potential Loyalists": "Engage with personalized follow-up offers and second-purchase bundle discounts.",
    "Recent Customers": "Send onboarding sequences, product care tips, and first-month cross-sell recommendations.",
    "At Risk": "Launch win-back campaigns with time-limited vouchers and satisfaction check-ins.",
    "Cant Lose Them": "Prioritize high-touch outreach, exclusive recovery offers, and service issue resolution.",
    "Hibernating": "Re-activate with seasonal clearance campaigns or low-friction category reminders.",
}

RFM_SEGMENT_SQL_CASE = """
CASE
    WHEN r_score >= 4 AND f_score >= 4 AND m_score >= 4 THEN 'Champions'
    WHEN r_score >= 3 AND f_score >= 3 THEN 'Loyal Customers'
    WHEN r_score >= 4 AND f_score <= 2 THEN 'Recent Customers'
    WHEN r_score >= 3 AND f_score <= 2 THEN 'Potential Loyalists'
    WHEN r_score <= 2 AND f_score >= 4 THEN 'Cant Lose Them'
    WHEN r_score = 2 AND f_score >= 2 THEN 'At Risk'
    ELSE 'Hibernating'
END
"""


def _date_where(
    start_date: Optional[str],
    end_date: Optional[str],
    alias: str = "o",
) -> tuple[list[str], list]:
    clauses: list[str] = []
    params: list = []
    if start_date:
        clauses.append(f"SUBSTR({alias}.order_purchase_timestamp, 1, 10) >= ?")
        params.append(start_date)
    if end_date:
        clauses.append(f"SUBSTR({alias}.order_purchase_timestamp, 1, 10) <= ?")
        params.append(end_date)
    return clauses, params


@router.get("/overview")
def get_overview(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
) -> dict:
    """Executive KPIs and order status breakdown."""
    clauses, params = _date_where(start_date, end_date, "o")
    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    kpi_sql = f"""
    WITH filtered_orders AS (
        SELECT
            o.order_id,
            o.customer_id,
            o.order_status,
            o.order_delivered_customer_date,
            o.order_estimated_delivery_date,
            c.customer_unique_id
        FROM orders o
        JOIN customers c ON o.customer_id = c.customer_id
        {where_sql}
    ),
    order_payments_agg AS (
        SELECT order_id, SUM(payment_value) AS order_payment
        FROM order_payments
        GROUP BY order_id
    ),
    order_reviews_agg AS (
        SELECT order_id, AVG(review_score) AS avg_score
        FROM order_reviews
        GROUP BY order_id
    ),
    customer_order_counts AS (
        SELECT customer_unique_id, COUNT(DISTINCT order_id) AS cnt
        FROM filtered_orders
        GROUP BY customer_unique_id
    )
    SELECT
        ROUND(COALESCE(SUM(op.order_payment), 0), 2) AS total_gmv,
        COUNT(DISTINCT fo.order_id) AS total_orders,
        COUNT(DISTINCT CASE WHEN fo.order_status = 'delivered' THEN fo.order_id END) AS delivered_orders,
        COUNT(DISTINCT fo.customer_unique_id) AS active_customers,
        ROUND(COALESCE(AVG(op.order_payment), 0), 2) AS average_order_value,
        ROUND(
            100.0 * (SELECT COUNT(*) FROM customer_order_counts WHERE cnt >= 2)
            / NULLIF((SELECT COUNT(*) FROM customer_order_counts), 0),
            2
        ) AS repeat_purchase_rate,
        ROUND(COALESCE(AVG(orr.avg_score), 0), 2) AS avg_review_score,
        ROUND(
            100.0 * SUM(
                CASE
                    WHEN fo.order_status = 'delivered'
                     AND fo.order_delivered_customer_date IS NOT NULL
                     AND fo.order_estimated_delivery_date IS NOT NULL
                     AND fo.order_delivered_customer_date <= fo.order_estimated_delivery_date
                    THEN 1 ELSE 0
                END
            ) / NULLIF(
                SUM(
                    CASE
                        WHEN fo.order_status = 'delivered'
                         AND fo.order_delivered_customer_date IS NOT NULL
                         AND fo.order_estimated_delivery_date IS NOT NULL
                        THEN 1 ELSE 0
                    END
                ), 0
            ),
            2
        ) AS on_time_delivery_rate
    FROM filtered_orders fo
    LEFT JOIN order_payments_agg op ON fo.order_id = op.order_id
    LEFT JOIN order_reviews_agg orr ON fo.order_id = orr.order_id;
    """.strip()

    status_sql = f"""
    WITH filtered_orders AS (
        SELECT o.order_id, o.order_status
        FROM orders o
        {where_sql}
    ),
    order_payments_agg AS (
        SELECT order_id, SUM(payment_value) AS order_payment
        FROM order_payments
        GROUP BY order_id
    ),
    total_cnt AS (
        SELECT COUNT(*) AS n FROM filtered_orders
    )
    SELECT
        fo.order_status AS status,
        COUNT(DISTINCT fo.order_id) AS count,
        ROUND(100.0 * COUNT(DISTINCT fo.order_id) / NULLIF((SELECT n FROM total_cnt), 0), 2) AS percentage,
        ROUND(COALESCE(SUM(op.order_payment), 0), 2) AS revenue
    FROM filtered_orders fo
    LEFT JOIN order_payments_agg op ON fo.order_id = op.order_id
    GROUP BY fo.order_status
    ORDER BY count DESC;
    """.strip()

    with get_db(readonly=True) as conn:
        kpi_rows, ms1 = execute_timed(conn, kpi_sql, params)
        status_rows, ms2 = execute_timed(conn, status_sql, params)

    kpis = kpi_rows[0] if kpi_rows else {}
    return {
        "data": {
            "kpis": kpis,
            "order_status_breakdown": status_rows,
        },
        "sql": kpi_sql,
        "execution_ms": round(ms1 + ms2, 2),
    }


@router.get("/sales-trends")
def get_sales_trends(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
) -> dict:
    """Monthly revenue, order volume, AOV, and MoM growth."""
    clauses, params = _date_where(start_date, end_date, "o")
    clauses.append("o.order_purchase_timestamp IS NOT NULL")
    clauses.append("o.order_status NOT IN ('canceled', 'unavailable')")

    joins = ""
    if state:
        joins += "\nJOIN customers c ON o.customer_id = c.customer_id"
        clauses.append("c.customer_state = ?")
        params.append(state)

    if category:
        joins += """
        JOIN order_items oi ON o.order_id = oi.order_id
        JOIN products p ON oi.product_id = p.product_id
        LEFT JOIN product_categories pc ON p.product_category_name = pc.category_name
        """
        clauses.append("COALESCE(pc.category_name_english, p.product_category_name) = ?")
        params.append(category)
        revenue_expr = "SUM(oi.price + oi.freight_value)"
        item_join = ""
    else:
        item_join = """
        LEFT JOIN (
            SELECT order_id, SUM(payment_value) AS order_payment
            FROM order_payments
            GROUP BY order_id
        ) op ON o.order_id = op.order_id
        """
        revenue_expr = "COALESCE(SUM(op.order_payment), 0)"

    where_sql = f"WHERE {' AND '.join(clauses)}"

    sql = f"""
    WITH monthly AS (
        SELECT
            SUBSTR(o.order_purchase_timestamp, 1, 7) AS month,
            ROUND({revenue_expr}, 2) AS revenue,
            COUNT(DISTINCT o.order_id) AS orders
        FROM orders o
        {joins}
        {item_join}
        {where_sql}
        GROUP BY SUBSTR(o.order_purchase_timestamp, 1, 7)
    ),
    with_lag AS (
        SELECT
            month,
            revenue,
            orders,
            ROUND(revenue / NULLIF(orders, 0), 2) AS aov,
            LAG(revenue) OVER (ORDER BY month) AS prev_revenue,
            LAG(orders) OVER (ORDER BY month) AS prev_orders
        FROM monthly
    )
    SELECT
        month,
        revenue,
        orders,
        aov,
        CASE
            WHEN prev_revenue IS NULL OR prev_revenue = 0 THEN NULL
            ELSE ROUND(100.0 * (revenue - prev_revenue) / prev_revenue, 2)
        END AS mom_revenue_growth_pct,
        CASE
            WHEN prev_orders IS NULL OR prev_orders = 0 THEN NULL
            ELSE ROUND(100.0 * (orders - prev_orders) / prev_orders, 2)
        END AS mom_orders_growth_pct
    FROM with_lag
    ORDER BY month ASC;
    """.strip()

    with get_db(readonly=True) as conn:
        rows, elapsed_ms = execute_timed(conn, sql, params)

    return {
        "data": {"series": rows},
        "sql": sql,
        "execution_ms": elapsed_ms,
    }


@router.get("/rfm")
def get_rfm_analytics(
    segment: Optional[str] = Query(None),
    sample_limit: int = Query(300, ge=10, le=1000),
) -> dict:
    """SQL-computed RFM customer segmentation."""
    rfm_cte = f"""
    WITH max_date AS (
        SELECT MAX(order_purchase_timestamp) AS ref_ts
        FROM orders
        WHERE order_status = 'delivered' AND order_purchase_timestamp IS NOT NULL
    ),
    customer_orders AS (
        SELECT
            c.customer_unique_id,
            MAX(c.customer_state) AS customer_state,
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
    scored AS (
        SELECT
            customer_unique_id,
            customer_state,
            recency_days,
            frequency,
            monetary,
            NTILE(5) OVER (ORDER BY recency_days DESC) AS r_score,
            NTILE(5) OVER (ORDER BY frequency ASC, monetary ASC) AS f_score,
            NTILE(5) OVER (ORDER BY monetary ASC) AS m_score
        FROM customer_orders
    ),
    segmented AS (
        SELECT
            *,
            (CAST(r_score AS TEXT) || CAST(f_score AS TEXT) || CAST(m_score AS TEXT)) AS rfm_score,
            {RFM_SEGMENT_SQL_CASE} AS segment
        FROM scored
    )
    """

    summary_sql = f"""
    {rfm_cte},
    totals AS (SELECT COUNT(*) AS total_customers FROM segmented)
    SELECT
        segment,
        COUNT(*) AS customer_count,
        ROUND(100.0 * COUNT(*) / NULLIF((SELECT total_customers FROM totals), 0), 2) AS percentage,
        ROUND(AVG(recency_days), 1) AS avg_recency_days,
        ROUND(AVG(frequency), 2) AS avg_frequency,
        ROUND(AVG(monetary), 2) AS avg_monetary,
        ROUND(SUM(monetary), 2) AS total_revenue
    FROM segmented
    GROUP BY segment
    ORDER BY total_revenue DESC;
    """.strip()

    score_dist_sql = f"""
    {rfm_cte}
    SELECT
        r_score,
        f_score,
        COUNT(*) AS customer_count,
        ROUND(AVG(monetary), 2) AS avg_monetary
    FROM segmented
    GROUP BY r_score, f_score
    ORDER BY r_score DESC, f_score DESC;
    """.strip()

    seg_filter_clause = "WHERE segment = ?" if segment else ""
    seg_params: list = [segment] if segment else []

    scatter_sql = f"""
    {rfm_cte}
    SELECT
        customer_unique_id,
        recency_days,
        frequency,
        monetary,
        r_score,
        f_score,
        m_score,
        segment
    FROM segmented
    {seg_filter_clause}
    ORDER BY RANDOM()
    LIMIT ?;
    """.strip()

    preview_sql = f"""
    {rfm_cte}
    SELECT
        customer_unique_id,
        customer_state,
        recency_days,
        frequency,
        monetary,
        rfm_score,
        segment
    FROM segmented
    {seg_filter_clause}
    ORDER BY monetary DESC, frequency DESC
    LIMIT 50;
    """.strip()

    ref_sql = """
    SELECT SUBSTR(MAX(order_purchase_timestamp), 1, 10) AS reference_date
    FROM orders
    WHERE order_status = 'delivered' AND order_purchase_timestamp IS NOT NULL;
    """.strip()

    with get_db(readonly=True) as conn:
        ref_rows, ms0 = execute_timed(conn, ref_sql)
        summary_rows, ms1 = execute_timed(conn, summary_sql)
        score_rows, ms2 = execute_timed(conn, score_dist_sql)
        scatter_rows, ms3 = execute_timed(conn, scatter_sql, [*seg_params, sample_limit])
        preview_rows, ms4 = execute_timed(conn, preview_sql, seg_params)

    for row in summary_rows:
        row["recommendation"] = RFM_RECOMMENDATIONS.get(row["segment"], "")

    total_customers = sum(r["customer_count"] for r in summary_rows)
    reference_date = ref_rows[0]["reference_date"] if ref_rows else None

    return {
        "data": {
            "reference_date": reference_date,
            "total_customers": total_customers,
            "segments": summary_rows,
            "score_distribution": score_rows,
            "scatter_points": scatter_rows,
            "customer_preview": preview_rows,
        },
        "sql": summary_sql,
        "execution_ms": round(ms0 + ms1 + ms2 + ms3 + ms4, 2),
    }


@router.get("/top-products")
def get_top_products(
    limit: int = Query(15, ge=1, le=100),
    sort_by: str = Query("revenue", pattern="^(revenue|units|orders|avg_price)$"),
    category: Optional[str] = Query(None),
) -> dict:
    """Top-selling products and top categories."""
    sort_map = {
        "revenue": "revenue DESC",
        "units": "units_sold DESC",
        "orders": "order_count DESC",
        "avg_price": "avg_price DESC",
    }
    order_clause = sort_map[sort_by]

    where_clauses = ["o.order_status NOT IN ('canceled', 'unavailable')"]
    params: list = []
    if category:
        where_clauses.append("COALESCE(pc.category_name_english, p.product_category_name) = ?")
        params.append(category)
    where_sql = "WHERE " + " AND ".join(where_clauses)

    products_sql = f"""
    WITH order_reviews_agg AS (
        SELECT order_id, AVG(review_score) AS avg_score
        FROM order_reviews
        GROUP BY order_id
    )
    SELECT
        oi.product_id,
        COALESCE(pc.category_name_english, p.product_category_name, 'uncategorized') AS category,
        ROUND(SUM(oi.price), 2) AS revenue,
        COUNT(*) AS units_sold,
        COUNT(DISTINCT oi.order_id) AS order_count,
        ROUND(AVG(oi.price), 2) AS avg_price,
        ROUND(AVG(orr.avg_score), 2) AS avg_review_score
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.order_id
    JOIN products p ON oi.product_id = p.product_id
    LEFT JOIN product_categories pc ON p.product_category_name = pc.category_name
    LEFT JOIN order_reviews_agg orr ON oi.order_id = orr.order_id
    {where_sql}
    GROUP BY oi.product_id, category
    ORDER BY {order_clause}
    LIMIT ?;
    """.strip()

    categories_sql = """
    WITH cat_agg AS (
        SELECT
            COALESCE(pc.category_name_english, p.product_category_name, 'uncategorized') AS category,
            ROUND(SUM(oi.price), 2) AS revenue,
            COUNT(*) AS units_sold,
            COUNT(DISTINCT oi.order_id) AS order_count,
            ROUND(AVG(oi.price), 2) AS avg_price
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.order_id
        JOIN products p ON oi.product_id = p.product_id
        LEFT JOIN product_categories pc ON p.product_category_name = pc.category_name
        WHERE o.order_status NOT IN ('canceled', 'unavailable')
        GROUP BY category
    ),
    total_rev AS (SELECT SUM(revenue) AS rev FROM cat_agg)
    SELECT
        category,
        revenue,
        units_sold,
        order_count,
        avg_price,
        ROUND(100.0 * revenue / NULLIF((SELECT rev FROM total_rev), 0), 2) AS revenue_share_pct
    FROM cat_agg
    ORDER BY revenue DESC
    LIMIT ?;
    """.strip()

    with get_db(readonly=True) as conn:
        top_products, ms1 = execute_timed(conn, products_sql, [*params, limit])
        top_categories, ms2 = execute_timed(conn, categories_sql, [limit])

    return {
        "data": {
            "top_products": top_products,
            "top_categories": top_categories,
        },
        "sql": products_sql,
        "execution_ms": round(ms1 + ms2, 2),
    }


@router.get("/sellers")
def get_sellers_analytics(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    sort_by: str = Query(
        "revenue",
        pattern="^(revenue|orders|avg_review_score|on_time_rate|freight_ratio)$",
    ),
    sort_dir: str = Query("desc", pattern="^(asc|desc)$"),
    state: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
) -> dict:
    """Seller performance leaderboard and state summary."""
    sort_col_map = {
        "revenue": "total_revenue",
        "orders": "total_orders",
        "avg_review_score": "avg_review_score",
        "on_time_rate": "on_time_delivery_rate",
        "freight_ratio": "freight_ratio_pct",
    }
    sort_col = sort_col_map[sort_by]
    direction = "ASC" if sort_dir.lower() == "asc" else "DESC"

    clauses: list[str] = []
    params: list = []
    if state:
        clauses.append("s.seller_state = ?")
        params.append(state)
    if search:
        clauses.append("(s.seller_id LIKE ? OR LOWER(s.seller_city) LIKE LOWER(?))")
        like = f"%{search}%"
        params.extend([like, like])
    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    base_cte = f"""
    WITH order_reviews_agg AS (
        SELECT order_id, AVG(review_score) AS avg_score
        FROM order_reviews
        GROUP BY order_id
    ),
    seller_metrics AS (
        SELECT
            s.seller_id,
            s.seller_city,
            s.seller_state,
            ROUND(COALESCE(SUM(oi.price), 0), 2) AS total_revenue,
            COUNT(DISTINCT oi.order_id) AS total_orders,
            COUNT(oi.order_item_id) AS units_sold,
            ROUND(AVG(orr.avg_score), 2) AS avg_review_score,
            ROUND(
                100.0 * SUM(
                    CASE
                        WHEN o.order_status = 'delivered'
                         AND o.order_delivered_customer_date IS NOT NULL
                         AND o.order_estimated_delivery_date IS NOT NULL
                         AND o.order_delivered_customer_date <= o.order_estimated_delivery_date
                        THEN 1 ELSE 0
                    END
                ) / NULLIF(
                    SUM(
                        CASE
                            WHEN o.order_status = 'delivered'
                             AND o.order_delivered_customer_date IS NOT NULL
                             AND o.order_estimated_delivery_date IS NOT NULL
                            THEN 1 ELSE 0
                        END
                    ), 0
                ),
                2
            ) AS on_time_delivery_rate,
            ROUND(
                100.0 * COALESCE(SUM(oi.freight_value), 0)
                / NULLIF(COALESCE(SUM(oi.price), 0) + COALESCE(SUM(oi.freight_value), 0), 0),
                2
            ) AS freight_ratio_pct
        FROM sellers s
        JOIN order_items oi ON s.seller_id = oi.seller_id
        JOIN orders o ON oi.order_id = o.order_id
        LEFT JOIN order_reviews_agg orr ON o.order_id = orr.order_id
        {where_sql}
        GROUP BY s.seller_id, s.seller_city, s.seller_state
    )
    """

    count_sql = f"{base_cte} SELECT COUNT(*) AS total FROM seller_metrics;".strip()
    list_sql = f"""
    {base_cte}
    SELECT *
    FROM seller_metrics
    ORDER BY {sort_col} {direction} NULLS LAST, total_orders DESC
    LIMIT ? OFFSET ?;
    """.strip()

    state_sql = """
    WITH order_reviews_agg AS (
        SELECT order_id, AVG(review_score) AS avg_score
        FROM order_reviews
        GROUP BY order_id
    )
    SELECT
        s.seller_state AS state,
        COUNT(DISTINCT s.seller_id) AS seller_count,
        ROUND(COALESCE(SUM(oi.price), 0), 2) AS total_revenue,
        ROUND(AVG(orr.avg_score), 2) AS avg_review_score
    FROM sellers s
    JOIN order_items oi ON s.seller_id = oi.seller_id
    LEFT JOIN order_reviews_agg orr ON oi.order_id = orr.order_id
    GROUP BY s.seller_state
    ORDER BY total_revenue DESC;
    """.strip()

    offset = (page - 1) * page_size
    with get_db(readonly=True) as conn:
        cnt_rows, ms1 = execute_timed(conn, count_sql, params)
        total = cnt_rows[0]["total"] if cnt_rows else 0
        items, ms2 = execute_timed(conn, list_sql, [*params, page_size, offset])
        state_summary, ms3 = execute_timed(conn, state_sql)

    return {
        "data": {
            "leaderboard": {
                "items": items,
                **build_pagination(total, page, page_size),
            },
            "state_summary": state_summary,
        },
        "sql": list_sql,
        "execution_ms": round(ms1 + ms2 + ms3, 2),
    }


@router.get("/repeat-purchase")
def get_repeat_purchase(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
) -> dict:
    """Repeat purchase rate, order frequency distribution, and monthly new vs returning customers."""
    clauses, params = _date_where(start_date, end_date, "o")
    clauses.append("o.order_status NOT IN ('canceled', 'unavailable')")
    clauses.append("o.order_purchase_timestamp IS NOT NULL")
    where_sql = "WHERE " + " AND ".join(clauses)

    summary_sql = f"""
    WITH order_payments_agg AS (
        SELECT order_id, SUM(payment_value) AS order_payment
        FROM order_payments
        GROUP BY order_id
    ),
    customer_stats AS (
        SELECT
            c.customer_unique_id,
            COUNT(DISTINCT o.order_id) AS order_cnt,
            COALESCE(SUM(op.order_payment), 0) AS total_spend
        FROM customers c
        JOIN orders o ON c.customer_id = o.customer_id
        LEFT JOIN order_payments_agg op ON o.order_id = op.order_id
        {where_sql}
        GROUP BY c.customer_unique_id
    )
    SELECT
        COUNT(*) AS total_unique_customers,
        SUM(CASE WHEN order_cnt = 1 THEN 1 ELSE 0 END) AS one_time_customers,
        SUM(CASE WHEN order_cnt >= 2 THEN 1 ELSE 0 END) AS repeat_customers,
        ROUND(
            100.0 * SUM(CASE WHEN order_cnt >= 2 THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0),
            2
        ) AS repeat_purchase_rate,
        ROUND(AVG(order_cnt), 3) AS avg_orders_per_customer,
        ROUND(
            100.0 * SUM(CASE WHEN order_cnt >= 2 THEN total_spend ELSE 0 END)
            / NULLIF(SUM(total_spend), 0),
            2
        ) AS repeat_customer_revenue_share_pct
    FROM customer_stats;
    """.strip()

    dist_sql = f"""
    WITH customer_stats AS (
        SELECT
            c.customer_unique_id,
            COUNT(DISTINCT o.order_id) AS order_cnt
        FROM customers c
        JOIN orders o ON c.customer_id = o.customer_id
        {where_sql}
        GROUP BY c.customer_unique_id
    ),
    bucketed AS (
        SELECT
            CASE
                WHEN order_cnt = 1 THEN '1'
                WHEN order_cnt = 2 THEN '2'
                ELSE '3+'
            END AS order_bucket,
            CASE
                WHEN order_cnt = 1 THEN 1
                WHEN order_cnt = 2 THEN 2
                ELSE 3
            END AS sort_key
        FROM customer_stats
    ),
    totals AS (SELECT COUNT(*) AS n FROM bucketed)
    SELECT
        order_bucket,
        COUNT(*) AS customer_count,
        ROUND(100.0 * COUNT(*) / NULLIF((SELECT n FROM totals), 0), 2) AS percentage
    FROM bucketed
    GROUP BY order_bucket, sort_key
    ORDER BY sort_key ASC;
    """.strip()

    monthly_sql = f"""
    WITH customer_first_month AS (
        SELECT
            c.customer_unique_id,
            SUBSTR(MIN(o.order_purchase_timestamp), 1, 7) AS first_month
        FROM customers c
        JOIN orders o ON c.customer_id = o.customer_id
        WHERE o.order_status NOT IN ('canceled', 'unavailable')
          AND o.order_purchase_timestamp IS NOT NULL
        GROUP BY c.customer_unique_id
    ),
    monthly_orders AS (
        SELECT DISTINCT
            SUBSTR(o.order_purchase_timestamp, 1, 7) AS month,
            c.customer_unique_id
        FROM orders o
        JOIN customers c ON o.customer_id = c.customer_id
        {where_sql}
    )
    SELECT
        mo.month,
        SUM(CASE WHEN mo.month = cfm.first_month THEN 1 ELSE 0 END) AS new_customers,
        SUM(CASE WHEN mo.month > cfm.first_month THEN 1 ELSE 0 END) AS returning_customers,
        ROUND(
            100.0 * SUM(CASE WHEN mo.month > cfm.first_month THEN 1 ELSE 0 END)
            / NULLIF(COUNT(*), 0),
            2
        ) AS returning_rate_pct
    FROM monthly_orders mo
    JOIN customer_first_month cfm ON mo.customer_unique_id = cfm.customer_unique_id
    GROUP BY mo.month
    ORDER BY mo.month ASC;
    """.strip()

    with get_db(readonly=True) as conn:
        summary_rows, ms1 = execute_timed(conn, summary_sql, params)
        dist_rows, ms2 = execute_timed(conn, dist_sql, params)
        monthly_rows, ms3 = execute_timed(conn, monthly_sql, params)

    return {
        "data": {
            "summary": summary_rows[0] if summary_rows else {},
            "order_count_distribution": dist_rows,
            "monthly_new_vs_returning": monthly_rows,
        },
        "sql": monthly_sql,
        "execution_ms": round(ms1 + ms2 + ms3, 2),
    }
