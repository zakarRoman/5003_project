#!/opt/miniconda3/envs/gemini/bin/python
"""
Load the 9 raw Olist Brazilian E-Commerce CSVs into a normalized (3NF) SQLite database.

Usage:
    /opt/miniconda3/envs/gemini/bin/python db/load_olist.py
"""

from __future__ import annotations

import sqlite3
import time
from pathlib import Path
from typing import Any

import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = PROJECT_ROOT / "data" / "raw"
SCHEMA_PATH = PROJECT_ROOT / "db" / "schema.sql"
DB_PATH = PROJECT_ROOT / "db" / "olist.db"

FALLBACK_CATEGORY_TRANSLATIONS = {
    "pc_gamer": "pc_gamer",
    "portateis_cozinha_e_preparadores_de_alimentos": "portable_kitchen_food_preparers",
}


def _clean_str(val: Any) -> str | None:
    if pd.isna(val):
        return None
    s = str(val).strip()
    return s if s else None


def _clean_zip(val: Any) -> str:
    if pd.isna(val):
        return "00000"
    s = str(val).strip()
    if s.endswith(".0"):
        s = s[:-2]
    return s.zfill(5)


def _clean_int(val: Any) -> int | None:
    if pd.isna(val):
        return None
    return int(round(float(val)))


def _clean_float(val: Any) -> float | None:
    if pd.isna(val):
        return None
    return float(val)


def load_database() -> None:
    t0 = time.perf_counter()

    if DB_PATH.exists():
        DB_PATH.unlink()

    schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")

    conn = sqlite3.connect(DB_PATH)
    try:
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.execute("PRAGMA synchronous = NORMAL;")
        conn.executescript(schema_sql)

        # 1. Product categories (translations + any untranslated categories in products)
        trans_df = pd.read_csv(RAW_DIR / "product_category_name_translation.csv")
        products_df = pd.read_csv(RAW_DIR / "olist_products_dataset.csv")

        cat_map: dict[str, str] = {}
        for row in trans_df.itertuples(index=False):
            pt = _clean_str(row.product_category_name)
            en = _clean_str(row.product_category_name_english)
            if pt and en:
                cat_map[pt] = en

        for pt_raw in products_df["product_category_name"].dropna().unique():
            pt = _clean_str(pt_raw)
            if pt and pt not in cat_map:
                cat_map[pt] = FALLBACK_CATEGORY_TRANSLATIONS.get(pt, pt)

        with conn:
            conn.executemany(
                "INSERT INTO product_categories (category_name, category_name_english) VALUES (?, ?)",
                list(cat_map.items()),
            )

        # 2. Geolocation (deduplicate ~1M rows to 1 row per zip_code_prefix)
        geo_df = pd.read_csv(
            RAW_DIR / "olist_geolocation_dataset.csv",
            dtype={"geolocation_zip_code_prefix": str},
        )
        geo_df["zip_code_prefix"] = geo_df["geolocation_zip_code_prefix"].map(_clean_zip)
        geo_df["geolocation_city"] = geo_df["geolocation_city"].astype(str).str.strip()
        geo_df["geolocation_state"] = geo_df["geolocation_state"].astype(str).str.strip().str.upper()
        geo_agg = (
            geo_df.groupby("zip_code_prefix", as_index=False)
            .agg(
                geolocation_lat=("geolocation_lat", "mean"),
                geolocation_lng=("geolocation_lng", "mean"),
                city=("geolocation_city", "first"),
                state=("geolocation_state", "first"),
            )
        )
        with conn:
            conn.executemany(
                """
                INSERT INTO geolocation (zip_code_prefix, geolocation_lat, geolocation_lng, city, state)
                VALUES (?, ?, ?, ?, ?)
                """,
                geo_agg[["zip_code_prefix", "geolocation_lat", "geolocation_lng", "city", "state"]].itertuples(
                    index=False, name=None
                ),
            )

        # 3. Customers
        cust_df = pd.read_csv(
            RAW_DIR / "olist_customers_dataset.csv",
            dtype={"customer_zip_code_prefix": str},
        )
        cust_rows = [
            (
                _clean_str(r.customer_id),
                _clean_str(r.customer_unique_id),
                _clean_zip(r.customer_zip_code_prefix),
                _clean_str(r.customer_city) or "",
                (_clean_str(r.customer_state) or "").upper(),
            )
            for r in cust_df.itertuples(index=False)
        ]
        with conn:
            conn.executemany(
                """
                INSERT INTO customers (
                    customer_id, customer_unique_id, customer_zip_code_prefix, customer_city, customer_state
                ) VALUES (?, ?, ?, ?, ?)
                """,
                cust_rows,
            )

        # 4. Sellers
        sellers_df = pd.read_csv(
            RAW_DIR / "olist_sellers_dataset.csv",
            dtype={"seller_zip_code_prefix": str},
        )
        seller_rows = [
            (
                _clean_str(r.seller_id),
                _clean_zip(r.seller_zip_code_prefix),
                _clean_str(r.seller_city) or "",
                (_clean_str(r.seller_state) or "").upper(),
            )
            for r in sellers_df.itertuples(index=False)
        ]
        with conn:
            conn.executemany(
                """
                INSERT INTO sellers (
                    seller_id, seller_zip_code_prefix, seller_city, seller_state
                ) VALUES (?, ?, ?, ?)
                """,
                seller_rows,
            )

        # 5. Products (handle Olist's 'lenght' typo gracefully)
        name_len_col = (
            "product_name_lenght"
            if "product_name_lenght" in products_df.columns
            else "product_name_length"
        )
        desc_len_col = (
            "product_description_lenght"
            if "product_description_lenght" in products_df.columns
            else "product_description_length"
        )
        prod_rows = [
            (
                _clean_str(row["product_id"]),
                _clean_str(row["product_category_name"]),
                _clean_int(row[name_len_col]),
                _clean_int(row[desc_len_col]),
                _clean_int(row["product_photos_qty"]),
                _clean_float(row["product_weight_g"]),
                _clean_float(row["product_length_cm"]),
                _clean_float(row["product_height_cm"]),
                _clean_float(row["product_width_cm"]),
            )
            for _, row in products_df.iterrows()
        ]
        with conn:
            conn.executemany(
                """
                INSERT INTO products (
                    product_id, product_category_name, product_name_length,
                    product_description_length, product_photos_qty, product_weight_g,
                    product_length_cm, product_height_cm, product_width_cm
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                prod_rows,
            )

        # 6. Orders
        orders_df = pd.read_csv(RAW_DIR / "olist_orders_dataset.csv")
        order_rows = [
            (
                _clean_str(r.order_id),
                _clean_str(r.customer_id),
                _clean_str(r.order_status),
                _clean_str(r.order_purchase_timestamp),
                _clean_str(r.order_approved_at),
                _clean_str(r.order_delivered_carrier_date),
                _clean_str(r.order_delivered_customer_date),
                _clean_str(r.order_estimated_delivery_date),
            )
            for r in orders_df.itertuples(index=False)
        ]
        with conn:
            conn.executemany(
                """
                INSERT INTO orders (
                    order_id, customer_id, order_status, order_purchase_timestamp,
                    order_approved_at, order_delivered_carrier_date,
                    order_delivered_customer_date, order_estimated_delivery_date
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                order_rows,
            )

        # 7. Order Items
        items_df = pd.read_csv(RAW_DIR / "olist_order_items_dataset.csv")
        item_rows = [
            (
                _clean_str(r.order_id),
                int(r.order_item_id),
                _clean_str(r.product_id),
                _clean_str(r.seller_id),
                _clean_str(r.shipping_limit_date),
                float(r.price),
                float(r.freight_value),
            )
            for r in items_df.itertuples(index=False)
        ]
        with conn:
            conn.executemany(
                """
                INSERT INTO order_items (
                    order_id, order_item_id, product_id, seller_id,
                    shipping_limit_date, price, freight_value
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                item_rows,
            )

        # 8. Order Payments
        pay_df = pd.read_csv(RAW_DIR / "olist_order_payments_dataset.csv")
        pay_rows = [
            (
                _clean_str(r.order_id),
                int(r.payment_sequential),
                _clean_str(r.payment_type),
                int(r.payment_installments),
                float(r.payment_value),
            )
            for r in pay_df.itertuples(index=False)
        ]
        with conn:
            conn.executemany(
                """
                INSERT INTO order_payments (
                    order_id, payment_sequential, payment_type, payment_installments, payment_value
                ) VALUES (?, ?, ?, ?, ?)
                """,
                pay_rows,
            )

        # 9. Order Reviews (deduplicate composite PK (review_id, order_id))
        rev_df = pd.read_csv(RAW_DIR / "olist_order_reviews_dataset.csv")
        rev_df = rev_df.drop_duplicates(subset=["review_id", "order_id"], keep="last")
        rev_rows = [
            (
                _clean_str(r.review_id),
                _clean_str(r.order_id),
                int(r.review_score),
                _clean_str(r.review_comment_title),
                _clean_str(r.review_comment_message),
                _clean_str(r.review_creation_date),
                _clean_str(r.review_answer_timestamp),
            )
            for r in rev_df.itertuples(index=False)
        ]
        with conn:
            conn.executemany(
                """
                INSERT INTO order_reviews (
                    review_id, order_id, review_score, review_comment_title,
                    review_comment_message, review_creation_date, review_answer_timestamp
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                rev_rows,
            )

        conn.execute("ANALYZE;")

        # Integrity & Row Count Verification
        fk_issues = conn.execute("PRAGMA foreign_key_check;").fetchall()
        integrity = conn.execute("PRAGMA integrity_check;").fetchone()[0]

        tables = [
            "product_categories",
            "geolocation",
            "customers",
            "sellers",
            "products",
            "orders",
            "order_items",
            "order_payments",
            "order_reviews",
        ]
        print(f"Database created: {DB_PATH}")
        print(f"Integrity check : {integrity}")
        print(f"FK violations   : {len(fk_issues)}")
        print("-" * 42)
        for tbl in tables:
            cnt = conn.execute(f"SELECT COUNT(*) FROM {tbl}").fetchone()[0]
            print(f"  {tbl:<22} {cnt:>10,} rows")
        print("-" * 42)
        print(f"Loaded in {time.perf_counter() - t0:.2f}s")

        if fk_issues or integrity != "ok":
            raise RuntimeError(f"Integrity check failed: fk={fk_issues}, integrity={integrity}")
    finally:
        conn.close()


if __name__ == "__main__":
    load_database()
