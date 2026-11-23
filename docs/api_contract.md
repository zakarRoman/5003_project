# Olist E-Commerce Analytics & Administration — REST API Contract

**Base URL (Dev):** `http://127.0.0.1:8000` (proxied via Vite at `/api`)  
**Content-Type:** `application/json`  
**CORS:** Enabled for local development (`http://localhost:5173`, `http://127.0.0.1:5173`, `*`).

---

## Conventions

### Analytics Response Envelope
Every `/api/analytics/*` endpoint returns a uniform envelope containing the query result, the exact SQL executed, and execution timing in milliseconds:

```json
{
  "data": {},
  "sql": "SELECT ...",
  "execution_ms": 14.28
}
```

### Pagination Envelope (Admin Endpoints)
List endpoints (`GET /api/orders`, `GET /api/customers`, and seller leaderboard inside `GET /api/analytics/sellers`) return:

```json
{
  "items": [],
  "total": 99441,
  "page": 1,
  "page_size": 20,
  "total_pages": 4973
}
```

### Error Responses
- `400 Bad Request` / `422 Unprocessable Entity`: Validation or malformed parameter error.
- `404 Not Found`: Resource ID does not exist (`{"detail": "Order not found"}`).
- `409 Conflict`: Referential integrity conflict (e.g., deleting a customer with existing orders without `?cascade=true`, or duplicate primary key on `POST`).

```json
{
  "detail": "Human-readable error description"
}
```

---

## 1. Health & Metadata

### `GET /api/health`
Health check and database connectivity verification.

**Response `200 OK`:**
```json
{
  "status": "ok",
  "database": "connected",
  "db_path": "db/olist.db",
  "tables_count": 9
}
```

---

### `GET /api/meta/schema`
Returns full relational schema metadata (tables, columns, primary keys, foreign keys, row counts) for the SQL & Schema Explorer.

**Response `200 OK`:**
```json
{
  "tables": [
    {
      "name": "orders",
      "row_count": 99441,
      "columns": [
        {
          "name": "order_id",
          "type": "TEXT",
          "nullable": false,
          "primary_key": true,
          "default": null
        },
        {
          "name": "customer_id",
          "type": "TEXT",
          "nullable": false,
          "primary_key": false,
          "default": null
        }
      ],
      "foreign_keys": [
        {
          "from_column": "customer_id",
          "to_table": "customers",
          "to_column": "customer_id"
        }
      ]
    }
  ]
}
```

---

### `GET /api/meta/filters`
Returns distinct filter values for dropdowns across analytics and admin views.

**Response `200 OK`:**
```json
{
  "order_statuses": [
    "delivered",
    "shipped",
    "canceled",
    "unavailable",
    "invoiced",
    "processing",
    "created",
    "approved"
  ],
  "customer_states": ["AC", "AL", "AM", "AP", "BA", "..."],
  "categories": [
    "agro_industry_and_commerce",
    "air_conditioning",
    "art",
    "bed_bath_table",
    "..."
  ],
  "rfm_segments": [
    "Champions",
    "Loyal Customers",
    "Potential Loyalists",
    "Recent Customers",
    "At Risk",
    "Cant Lose Them",
    "Hibernating"
  ],
  "date_range": {
    "min_date": "2016-09-04",
    "max_date": "2018-10-17"
  }
}
```

---

## 2. Analytics Endpoints

### `GET /api/analytics/overview`
Executive KPIs and order status breakdown.

**Query Params:**
- `start_date` (optional, `YYYY-MM-DD`)
- `end_date` (optional, `YYYY-MM-DD`)

**Response `200 OK`:**
```json
{
  "data": {
    "kpis": {
      "total_gmv": 15843553.24,
      "total_orders": 99441,
      "delivered_orders": 96478,
      "active_customers": 96096,
      "average_order_value": 159.33,
      "repeat_purchase_rate": 3.12,
      "avg_review_score": 4.09,
      "on_time_delivery_rate": 91.89
    },
    "order_status_breakdown": [
      {
        "status": "delivered",
        "count": 96478,
        "percentage": 97.02,
        "revenue": 15419773.75
      }
    ]
  },
  "sql": "SELECT ...",
  "execution_ms": 18.45
}
```

---

### `GET /api/analytics/sales-trends`
Monthly revenue, order volume, AOV, and Month-over-Month (MoM) growth.

**Query Params:**
- `start_date` (optional, `YYYY-MM-DD`)
- `end_date` (optional, `YYYY-MM-DD`)
- `state` (optional, 2-letter Brazilian state code e.g. `SP`, `RJ`)
- `category` (optional, English category name e.g. `bed_bath_table`)

**Response `200 OK`:**
```json
{
  "data": {
    "series": [
      {
        "month": "2017-01",
        "revenue": 138488.04,
        "orders": 800,
        "aov": 173.11,
        "mom_revenue_growth_pct": null,
        "mom_orders_growth_pct": null
      },
      {
        "month": "2017-02",
        "revenue": 291908.01,
        "orders": 1780,
        "aov": 163.99,
        "mom_revenue_growth_pct": 110.78,
        "mom_orders_growth_pct": 122.5
      }
    ]
  },
  "sql": "SELECT ...",
  "execution_ms": 22.10
}
```

---

### `GET /api/analytics/rfm`
SQL-computed RFM (Recency, Frequency, Monetary) customer segmentation on unique customers (`customer_unique_id`) with valid/delivered orders.

**Query Params:**
- `segment` (optional, filter customer preview & scatter points by segment name)
- `sample_limit` (optional, integer, default `300`, max `1000` — number of scatter points returned)

**Response `200 OK`:**
```json
{
  "data": {
    "reference_date": "2018-09-03",
    "total_customers": 93358,
    "segments": [
      {
        "segment": "Champions",
        "customer_count": 12450,
        "percentage": 13.34,
        "avg_recency_days": 42.5,
        "avg_frequency": 1.35,
        "avg_monetary": 385.20,
        "total_revenue": 4795740.00,
        "recommendation": "Reward with VIP loyalty perks, early access, and referral incentives."
      }
    ],
    "score_distribution": [
      {
        "r_score": 5,
        "f_score": 5,
        "customer_count": 1234,
        "avg_monetary": 410.50
      }
    ],
    "scatter_points": [
      {
        "customer_unique_id": "abc123...",
        "recency_days": 18,
        "frequency": 3,
        "monetary": 640.50,
        "r_score": 5,
        "f_score": 5,
        "m_score": 5,
        "segment": "Champions"
      }
    ],
    "customer_preview": [
      {
        "customer_unique_id": "abc123...",
        "customer_state": "SP",
        "recency_days": 18,
        "frequency": 3,
        "monetary": 640.50,
        "rfm_score": "555",
        "segment": "Champions"
      }
    ]
  },
  "sql": "WITH ...",
  "execution_ms": 85.40
}
```

---

### `GET /api/analytics/top-products`
Top-selling products and top-performing categories.

**Query Params:**
- `limit` (optional, integer, default `15`, max `100`)
- `sort_by` (optional, `revenue` | `units` | `orders` | `avg_price`, default `revenue`)
- `category` (optional, English category name)

**Response `200 OK`:**
```json
{
  "data": {
    "top_products": [
      {
        "product_id": "bb50f2e236e5eea0100680137654686c",
        "category": "health_beauty",
        "revenue": 63885.00,
        "units_sold": 195,
        "order_count": 188,
        "avg_price": 327.62,
        "avg_review_score": 4.21
      }
    ],
    "top_categories": [
      {
        "category": "health_beauty",
        "revenue": 1258681.34,
        "units_sold": 9670,
        "order_count": 8836,
        "avg_price": 130.16,
        "revenue_share_pct": 9.26
      }
    ]
  },
  "sql": "SELECT ...",
  "execution_ms": 34.12
}
```

---

### `GET /api/analytics/sellers`
Seller performance leaderboard (paginated) + seller metrics aggregated by state.

**Query Params:**
- `page` (optional, int, default `1`)
- `page_size` (optional, int, default `20`, max `100`)
- `sort_by` (optional, `revenue` | `orders` | `avg_review_score` | `on_time_rate` | `freight_ratio`, default `revenue`)
- `sort_dir` (optional, `desc` | `asc`, default `desc`)
- `state` (optional, 2-letter seller state code)
- `search` (optional, partial `seller_id` or `seller_city`)

**Response `200 OK`:**
```json
{
  "data": {
    "leaderboard": {
      "items": [
        {
          "seller_id": "4869f7a5dfa277a7dca6462dcf3b52b2",
          "seller_city": "guariba",
          "seller_state": "SP",
          "total_revenue": 229472.63,
          "total_orders": 1132,
          "units_sold": 1156,
          "avg_review_score": 4.12,
          "on_time_delivery_rate": 94.25,
          "freight_ratio_pct": 8.75
        }
      ],
      "total": 3095,
      "page": 1,
      "page_size": 20,
      "total_pages": 155
    },
    "state_summary": [
      {
        "state": "SP",
        "seller_count": 1849,
        "total_revenue": 8750000.00,
        "avg_review_score": 4.10
      }
    ]
  },
  "sql": "SELECT ...",
  "execution_ms": 48.90
}
```

---

### `GET /api/analytics/repeat-purchase`
Repeat purchase KPIs, customer order-frequency distribution, and monthly new vs returning customers.

**Query Params:**
- `start_date` (optional, `YYYY-MM-DD`)
- `end_date` (optional, `YYYY-MM-DD`)

**Response `200 OK`:**
```json
{
  "data": {
    "summary": {
      "total_unique_customers": 96096,
      "one_time_customers": 93099,
      "repeat_customers": 2997,
      "repeat_purchase_rate": 3.12,
      "avg_orders_per_customer": 1.035,
      "repeat_customer_revenue_share_pct": 6.45
    },
    "order_count_distribution": [
      {
        "order_bucket": "1",
        "customer_count": 93099,
        "percentage": 96.88
      },
      {
        "order_bucket": "2",
        "customer_count": 2745,
        "percentage": 2.86
      },
      {
        "order_bucket": "3+",
        "customer_count": 252,
        "percentage": 0.26
      }
    ],
    "monthly_new_vs_returning": [
      {
        "month": "2017-06",
        "new_customers": 3100,
        "returning_customers": 85,
        "returning_rate_pct": 2.67
      }
    ]
  },
  "sql": "WITH ...",
  "execution_ms": 41.20
}
```

---

## 3. Order Administration (CRUD)

### `GET /api/orders`
Paginated, searchable, filterable list of orders joined with customer summary and payment total.

**Query Params:**
- `page` (int, default `1`)
- `page_size` (int, default `20`, max `100`)
- `search` (optional, matches `order_id` or `customer_id` prefix/substring)
- `status` (optional, exact `order_status`)
- `state` (optional, `customer_state`)
- `date_from` (optional, `YYYY-MM-DD`)
- `date_to` (optional, `YYYY-MM-DD`)
- `sort_by` (optional, `order_purchase_timestamp` | `total_payment` | `order_status`, default `order_purchase_timestamp`)
- `sort_dir` (optional, `desc` | `asc`, default `desc`)

**Response `200 OK`:**
```json
{
  "items": [
    {
      "order_id": "e481f51cbdc54678b7cc49136f2d6af7",
      "customer_id": "9ef432eb6251297304e76186b10a928d",
      "customer_city": "sao paulo",
      "customer_state": "SP",
      "order_status": "delivered",
      "order_purchase_timestamp": "2017-10-02 10:56:33",
      "order_delivered_customer_date": "2017-10-10 21:25:13",
      "order_estimated_delivery_date": "2017-10-18 00:00:00",
      "item_count": 1,
      "total_payment": 38.71,
      "review_score": 4
    }
  ],
  "total": 99441,
  "page": 1,
  "page_size": 20,
  "total_pages": 4973
}
```

---

### `GET /api/orders/{order_id}`
Full relational detail for a single order.

**Response `200 OK`:**
```json
{
  "order": {
    "order_id": "e481f51cbdc54678b7cc49136f2d6af7",
    "customer_id": "9ef432eb6251297304e76186b10a928d",
    "order_status": "delivered",
    "order_purchase_timestamp": "2017-10-02 10:56:33",
    "order_approved_at": "2017-10-02 11:07:15",
    "order_delivered_carrier_date": "2017-10-04 19:55:00",
    "order_delivered_customer_date": "2017-10-10 21:25:13",
    "order_estimated_delivery_date": "2017-10-18 00:00:00"
  },
  "customer": {
    "customer_id": "9ef432eb6251297304e76186b10a928d",
    "customer_unique_id": "7c396fd4830fd04220f754e42b4e5bff",
    "customer_zip_code_prefix": "03149",
    "customer_city": "sao paulo",
    "customer_state": "SP"
  },
  "items": [
    {
      "order_item_id": 1,
      "product_id": "87285b34884572647811a353c7ac498a",
      "product_category_name": "housewares",
      "seller_id": "3504c0cb71d7fa48d967e0e4c94d59d9",
      "seller_city": "maua",
      "seller_state": "SP",
      "shipping_limit_date": "2017-10-06 11:07:15",
      "price": 29.99,
      "freight_value": 8.72
    }
  ],
  "payments": [
    {
      "payment_sequential": 1,
      "payment_type": "credit_card",
      "payment_installments": 1,
      "payment_value": 18.12
    }
  ],
  "reviews": [
    {
      "review_id": "a54f0611adc9ed256b57ede6b6eb5114",
      "review_score": 4,
      "review_comment_title": null,
      "review_comment_message": "Nice product",
      "review_creation_date": "2017-10-11 00:00:00",
      "review_answer_timestamp": "2017-10-12 03:43:48"
    }
  ]
}
```

---

### `POST /api/orders`
Create a new order (and optional items/payment) in a single atomic transaction. Validates `customer_id`, `product_id`, and `seller_id` foreign keys.

**Request Body:**
```json
{
  "order_id": "optional-custom-id-or-auto-uuid",
  "customer_id": "9ef432eb6251297304e76186b10a928d",
  "order_status": "created",
  "order_purchase_timestamp": "2026-11-22 10:00:00",
  "order_estimated_delivery_date": "2026-11-30 00:00:00",
  "items": [
    {
      "product_id": "87285b34884572647811a353c7ac498a",
      "seller_id": "3504c0cb71d7fa48d967e0e4c94d59d9",
      "shipping_limit_date": "2026-11-25 10:00:00",
      "price": 49.90,
      "freight_value": 12.00
    }
  ],
  "payment": {
    "payment_type": "credit_card",
    "payment_installments": 1,
    "payment_value": 61.90
  }
}
```

**Response `201 Created`:** Returns the full order detail object (same shape as `GET /api/orders/{order_id}`).

---

### `PUT /api/orders/{order_id}`
Update mutable order fields (status and delivery/approval timestamps).

**Request Body (all fields optional):**
```json
{
  "order_status": "delivered",
  "order_approved_at": "2026-11-22 10:05:00",
  "order_delivered_carrier_date": "2026-11-23 14:00:00",
  "order_delivered_customer_date": "2026-11-25 16:30:00",
  "order_estimated_delivery_date": "2026-11-30 00:00:00"
}
```

**Response `200 OK`:** Returns the updated full order detail object.

---

### `DELETE /api/orders/{order_id}`
Transactionally deletes dependent `order_items`, `order_payments`, `order_reviews`, and the `orders` row.

**Response `200 OK`:**
```json
{
  "deleted": true,
  "order_id": "e481f51cbdc54678b7cc49136f2d6af7",
  "deleted_counts": {
    "order_items": 1,
    "order_payments": 1,
    "order_reviews": 1,
    "orders": 1
  }
}
```

---

## 4. Customer Administration (CRUD)

### `GET /api/customers`
Paginated, searchable, filterable list of customers with order count, total spend, and RFM segment.

**Query Params:**
- `page` (int, default `1`)
- `page_size` (int, default `20`, max `100`)
- `search` (optional, matches `customer_id`, `customer_unique_id`, or `customer_city`)
- `state` (optional, 2-letter `customer_state`)
- `rfm_segment` (optional, e.g. `Champions`, `At Risk`)
- `sort_by` (optional, `customer_city` | `customer_state` | `order_count` | `total_spent`, default `total_spent`)
- `sort_dir` (optional, `desc` | `asc`, default `desc`)

**Response `200 OK`:**
```json
{
  "items": [
    {
      "customer_id": "9ef432eb6251297304e76186b10a928d",
      "customer_unique_id": "7c396fd4830fd04220f754e42b4e5bff",
      "customer_zip_code_prefix": "03149",
      "customer_city": "sao paulo",
      "customer_state": "SP",
      "order_count": 1,
      "total_spent": 38.71,
      "rfm_segment": "Loyal Customers"
    }
  ],
  "total": 99441,
  "page": 1,
  "page_size": 20,
  "total_pages": 4973
}
```

---

### `GET /api/customers/{customer_id}`
Customer profile, order history, and RFM metrics.

**Response `200 OK`:**
```json
{
  "customer": {
    "customer_id": "9ef432eb6251297304e76186b10a928d",
    "customer_unique_id": "7c396fd4830fd04220f754e42b4e5bff",
    "customer_zip_code_prefix": "03149",
    "customer_city": "sao paulo",
    "customer_state": "SP"
  },
  "rfm": {
    "recency_days": 335,
    "frequency": 1,
    "monetary": 38.71,
    "r_score": 2,
    "f_score": 1,
    "m_score": 1,
    "segment": "Hibernating"
  },
  "orders": [
    {
      "order_id": "e481f51cbdc54678b7cc49136f2d6af7",
      "order_status": "delivered",
      "order_purchase_timestamp": "2017-10-02 10:56:33",
      "total_payment": 38.71,
      "item_count": 1
    }
  ]
}
```

---

### `POST /api/customers`
Create a new customer record.

**Request Body:**
```json
{
  "customer_id": "optional-id-or-auto-uuid",
  "customer_unique_id": "optional-unique-id-or-auto-uuid",
  "customer_zip_code_prefix": "01310",
  "customer_city": "sao paulo",
  "customer_state": "SP"
}
```

**Response `201 Created`:**
```json
{
  "customer": {
    "customer_id": "...",
    "customer_unique_id": "...",
    "customer_zip_code_prefix": "01310",
    "customer_city": "sao paulo",
    "customer_state": "SP"
  }
}
```

---

### `PUT /api/customers/{customer_id}`
Update customer location fields.

**Request Body (all fields optional):**
```json
{
  "customer_zip_code_prefix": "20040",
  "customer_city": "rio de janeiro",
  "customer_state": "RJ"
}
```

**Response `200 OK`:**
```json
{
  "customer": {
    "customer_id": "...",
    "customer_unique_id": "...",
    "customer_zip_code_prefix": "20040",
    "customer_city": "rio de janeiro",
    "customer_state": "RJ"
  }
}
```

---

### `DELETE /api/customers/{customer_id}`
Safe delete of a customer. By default returns `409 Conflict` if the customer has existing orders. Pass `?cascade=true` to delete dependent orders (and their items/payments/reviews) first.

**Query Params:**
- `cascade` (optional, boolean, default `false`)

**Response `200 OK`:**
```json
{
  "deleted": true,
  "customer_id": "9ef432eb6251297304e76186b10a928d",
  "cascade_deleted_orders": 0
}
```

**Response `409 Conflict` (when `cascade=false` and orders exist):**
```json
{
  "detail": "Cannot delete customer with 1 existing order(s). Pass ?cascade=true to force delete."
}
```
