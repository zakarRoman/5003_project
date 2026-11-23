-- ============================================================================
-- Olist E-Commerce Pure SQL Analytics Queries (SQLite)
-- Each query is tagged with `-- @name: <query_name>` for programmatic loading.
-- ============================================================================

-- @name: executive_kpis
WITH valid_orders AS (
    SELECT
        o.order_id,
        o.customer_id,
        o.order_status
    FROM orders o
    WHERE o.order_status NOT IN ('canceled', 'unavailable')
),
order_revenue AS (
    SELECT
        vo.order_id,
        SUM(oi.price + oi.freight_value) AS order_total
    FROM valid_orders vo
    JOIN order_items oi ON oi.order_id = vo.order_id
    GROUP BY vo.order_id
),
customer_orders AS (
    SELECT
        c.customer_unique_id,
        COUNT(DISTINCT vo.order_id) AS order_cnt
    FROM customers c
    JOIN valid_orders vo ON vo.customer_id = c.customer_id
    GROUP BY c.customer_unique_id
),
order_counts AS (
    SELECT
        COUNT(*) AS total_orders,
        SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END) AS delivered_orders
    FROM orders
),
review_summary AS (
    SELECT ROUND(AVG(review_score), 2) AS avg_review_score
    FROM order_reviews
)
SELECT
    oc.total_orders,
    oc.delivered_orders,
    (SELECT COUNT(*) FROM customer_orders) AS unique_customers,
    ROUND(COALESCE(SUM(orev.order_total), 0), 2) AS gmv,
    ROUND(COALESCE(AVG(orev.order_total), 0), 2) AS aov,
    ROUND(
        100.0 * (SELECT SUM(CASE WHEN order_cnt >= 2 THEN 1 ELSE 0 END) FROM customer_orders)
        / NULLIF((SELECT COUNT(*) FROM customer_orders), 0),
        2
    ) AS repeat_purchase_rate_pct,
    rs.avg_review_score
FROM order_counts oc
CROSS JOIN review_summary rs
LEFT JOIN order_revenue orev ON 1 = 1;

-- @name: sales_trends_monthly
WITH monthly_base AS (
    SELECT
        strftime('%Y-%m', o.order_purchase_timestamp) AS month,
        COUNT(DISTINCT o.order_id) AS order_count,
        ROUND(SUM(oi.price + oi.freight_value), 2) AS gmv
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.order_status NOT IN ('canceled', 'unavailable')
    GROUP BY strftime('%Y-%m', o.order_purchase_timestamp)
)
SELECT
    month,
    order_count,
    gmv,
    ROUND(gmv / NULLIF(order_count, 0), 2) AS aov,
    ROUND(
        100.0 * (gmv - LAG(gmv) OVER (ORDER BY month))
        / NULLIF(LAG(gmv) OVER (ORDER BY month), 0),
        2
    ) AS mom_growth_pct
FROM monthly_base
ORDER BY month ASC;

-- @name: order_status_breakdown
SELECT
    order_status,
    COUNT(*) AS order_count,
    ROUND(100.0 * COUNT(*) / NULLIF(SUM(COUNT(*)) OVER (), 0), 2) AS pct_of_total
FROM orders
GROUP BY order_status
ORDER BY order_count DESC;

-- @name: rfm_segmentation
WITH ref_date AS (
    SELECT julianday(MAX(order_purchase_timestamp)) AS max_jd
    FROM orders
    WHERE order_status NOT IN ('canceled', 'unavailable')
),
customer_rfm AS (
    SELECT
        CAST(rd.max_jd - julianday(MAX(o.order_purchase_timestamp)) AS INTEGER) AS recency_days,
        COUNT(DISTINCT o.order_id) AS frequency,
        ROUND(SUM(oi.price + oi.freight_value), 2) AS monetary
    FROM customers c
    JOIN orders o ON o.customer_id = c.customer_id
    JOIN order_items oi ON oi.order_id = o.order_id
    CROSS JOIN ref_date rd
    WHERE o.order_status NOT IN ('canceled', 'unavailable')
    GROUP BY c.customer_unique_id
),
rfm_scores AS (
    SELECT
        recency_days,
        frequency,
        monetary,
        NTILE(5) OVER (ORDER BY recency_days DESC) AS r_score,
        NTILE(5) OVER (ORDER BY frequency ASC, monetary ASC) AS f_score,
        NTILE(5) OVER (ORDER BY monetary ASC) AS m_score
    FROM customer_rfm
),
rfm_labeled AS (
    SELECT
        recency_days,
        frequency,
        monetary,
        CASE
            WHEN r_score >= 4 AND f_score >= 4 AND m_score >= 4 THEN 'Champions'
            WHEN r_score >= 3 AND f_score >= 4 THEN 'Loyal Customers'
            WHEN r_score >= 4 AND f_score BETWEEN 2 AND 3 THEN 'Potential Loyalists'
            WHEN r_score = 5 AND f_score = 1 THEN 'Recent Customers'
            WHEN r_score = 4 AND f_score = 1 THEN 'Promising'
            WHEN r_score = 3 AND f_score = 3 THEN 'Need Attention'
            WHEN r_score = 3 AND f_score <= 2 THEN 'About to Sleep'
            WHEN r_score <= 2 AND f_score >= 3 THEN 'At Risk'
            ELSE 'Hibernating'
        END AS segment
    FROM rfm_scores
)
SELECT
    segment,
    COUNT(*) AS customer_count,
    ROUND(100.0 * COUNT(*) / NULLIF(SUM(COUNT(*)) OVER (), 0), 2) AS pct_customers,
    ROUND(AVG(recency_days), 1) AS avg_recency_days,
    ROUND(AVG(frequency), 2) AS avg_frequency,
    ROUND(AVG(monetary), 2) AS avg_monetary,
    ROUND(SUM(monetary), 2) AS total_revenue
FROM rfm_labeled
GROUP BY segment
ORDER BY total_revenue DESC;

-- @name: top_categories
WITH order_review_avg AS (
    SELECT order_id, AVG(review_score) AS avg_score
    FROM order_reviews
    GROUP BY order_id
)
SELECT
    COALESCE(pc.category_name_english, p.product_category_name, 'uncategorized') AS category_name,
    ROUND(SUM(oi.price), 2) AS revenue,
    COUNT(*) AS units_sold,
    COUNT(DISTINCT oi.order_id) AS order_count,
    ROUND(AVG(oi.price), 2) AS avg_price,
    ROUND(AVG(ora.avg_score), 2) AS avg_review_score
FROM order_items oi
JOIN orders o ON o.order_id = oi.order_id
JOIN products p ON p.product_id = oi.product_id
LEFT JOIN product_categories pc ON pc.category_name = p.product_category_name
LEFT JOIN order_review_avg ora ON ora.order_id = oi.order_id
WHERE o.order_status NOT IN ('canceled', 'unavailable')
GROUP BY COALESCE(pc.category_name_english, p.product_category_name, 'uncategorized')
ORDER BY revenue DESC;

-- @name: top_products
WITH order_review_avg AS (
    SELECT order_id, AVG(review_score) AS avg_score
    FROM order_reviews
    GROUP BY order_id
)
SELECT
    p.product_id,
    COALESCE(pc.category_name_english, p.product_category_name, 'uncategorized') AS category_name,
    ROUND(SUM(oi.price), 2) AS revenue,
    COUNT(*) AS units_sold,
    COUNT(DISTINCT oi.order_id) AS order_count,
    ROUND(AVG(oi.price), 2) AS avg_price,
    ROUND(AVG(ora.avg_score), 2) AS avg_review_score
FROM order_items oi
JOIN orders o ON o.order_id = oi.order_id
JOIN products p ON p.product_id = oi.product_id
LEFT JOIN product_categories pc ON pc.category_name = p.product_category_name
LEFT JOIN order_review_avg ora ON ora.order_id = oi.order_id
WHERE o.order_status NOT IN ('canceled', 'unavailable')
GROUP BY p.product_id, COALESCE(pc.category_name_english, p.product_category_name, 'uncategorized')
ORDER BY revenue DESC
LIMIT 50;

-- @name: seller_performance
WITH order_review_avg AS (
    SELECT order_id, AVG(review_score) AS avg_score
    FROM order_reviews
    GROUP BY order_id
),
seller_order_agg AS (
    SELECT
        oi.seller_id,
        oi.order_id,
        SUM(oi.price) AS order_revenue,
        SUM(oi.freight_value) AS order_freight,
        COUNT(*) AS item_count,
        MAX(CASE
            WHEN o.order_status = 'delivered'
             AND o.order_delivered_customer_date IS NOT NULL
             AND o.order_estimated_delivery_date IS NOT NULL
            THEN CASE
                WHEN o.order_delivered_customer_date <= o.order_estimated_delivery_date THEN 1.0
                ELSE 0.0
            END
        END) AS is_on_time,
        MAX(CASE
            WHEN o.order_status = 'delivered'
             AND o.order_delivered_customer_date IS NOT NULL
            THEN julianday(o.order_delivered_customer_date) - julianday(o.order_purchase_timestamp)
        END) AS delivery_days
    FROM order_items oi
    JOIN orders o ON o.order_id = oi.order_id
    WHERE o.order_status NOT IN ('canceled', 'unavailable')
    GROUP BY oi.seller_id, oi.order_id
)
SELECT
    s.seller_id,
    s.seller_city,
    s.seller_state,
    ROUND(SUM(soa.order_revenue), 2) AS revenue,
    ROUND(SUM(soa.order_freight), 2) AS freight_total,
    COUNT(*) AS order_count,
    SUM(soa.item_count) AS items_sold,
    ROUND(AVG(ora.avg_score), 2) AS avg_review_score,
    ROUND(100.0 * AVG(soa.is_on_time), 2) AS on_time_delivery_rate_pct,
    ROUND(AVG(soa.delivery_days), 1) AS avg_delivery_days
FROM seller_order_agg soa
JOIN sellers s ON s.seller_id = soa.seller_id
LEFT JOIN order_review_avg ora ON ora.order_id = soa.order_id
GROUP BY s.seller_id, s.seller_city, s.seller_state
ORDER BY revenue DESC;

-- @name: repeat_purchase_distribution
WITH customer_stats AS (
    SELECT
        c.customer_unique_id,
        COUNT(DISTINCT o.order_id) AS order_count,
        COALESCE(SUM(oi.price + oi.freight_value), 0) AS total_spent
    FROM customers c
    JOIN orders o ON o.customer_id = c.customer_id
    JOIN order_items oi ON oi.order_id = o.order_id
    WHERE o.order_status NOT IN ('canceled', 'unavailable')
    GROUP BY c.customer_unique_id
),
bucketed AS (
    SELECT
        CASE
            WHEN order_count = 1 THEN '1 order'
            WHEN order_count = 2 THEN '2 orders'
            ELSE '3+ orders'
        END AS frequency_bucket,
        CASE
            WHEN order_count = 1 THEN 1
            WHEN order_count = 2 THEN 2
            ELSE 3
        END AS sort_order,
        total_spent
    FROM customer_stats
)
SELECT
    frequency_bucket,
    COUNT(*) AS customer_count,
    ROUND(100.0 * COUNT(*) / NULLIF(SUM(COUNT(*)) OVER (), 0), 2) AS pct_customers,
    ROUND(SUM(total_spent), 2) AS total_revenue
FROM bucketed
GROUP BY frequency_bucket, sort_order
ORDER BY sort_order ASC;

-- @name: monthly_new_vs_returning
WITH valid_customer_orders AS (
    SELECT
        c.customer_unique_id,
        strftime('%Y-%m', o.order_purchase_timestamp) AS order_month
    FROM customers c
    JOIN orders o ON o.customer_id = c.customer_id
    WHERE o.order_status NOT IN ('canceled', 'unavailable')
),
first_purchase AS (
    SELECT
        customer_unique_id,
        MIN(order_month) AS first_month
    FROM valid_customer_orders
    GROUP BY customer_unique_id
)
SELECT
    vco.order_month AS month,
    COUNT(DISTINCT CASE WHEN vco.order_month = fp.first_month THEN vco.customer_unique_id END) AS new_customers,
    COUNT(DISTINCT CASE WHEN vco.order_month > fp.first_month THEN vco.customer_unique_id END) AS returning_customers,
    COUNT(DISTINCT vco.customer_unique_id) AS total_customers,
    ROUND(
        100.0 * COUNT(DISTINCT CASE WHEN vco.order_month > fp.first_month THEN vco.customer_unique_id END)
        / NULLIF(COUNT(DISTINCT vco.customer_unique_id), 0),
        2
    ) AS returning_rate_pct
FROM valid_customer_orders vco
JOIN first_purchase fp ON fp.customer_unique_id = vco.customer_unique_id
GROUP BY vco.order_month
ORDER BY vco.order_month ASC;
