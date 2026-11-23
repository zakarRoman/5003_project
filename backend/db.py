"""SQLite database connection and query execution helpers."""

from __future__ import annotations

import os
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator, Sequence

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = PROJECT_ROOT / "db" / "olist.db"


def get_db_path() -> Path:
    """Return the configured SQLite database path."""
    env_path = os.environ.get("OLIST_DB_PATH")
    return Path(env_path) if env_path else DEFAULT_DB_PATH


def open_connection(readonly: bool = False) -> sqlite3.Connection:
    """Open a SQLite connection with foreign keys enabled and Row factory set."""
    db_path = get_db_path()
    if readonly and db_path.exists():
        conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True, check_same_thread=False)
    else:
        conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


@contextmanager
def get_db(readonly: bool = False) -> Iterator[sqlite3.Connection]:
    """Context manager yielding a SQLite connection and closing it on exit."""
    conn = open_connection(readonly=readonly)
    try:
        yield conn
    finally:
        conn.close()


def rows_to_dicts(rows: Sequence[sqlite3.Row]) -> list[dict[str, Any]]:
    """Convert SQLite Row objects to plain Python dictionaries."""
    return [dict(row) for row in rows]


def execute_timed(
    conn: sqlite3.Connection,
    sql: str,
    params: Sequence[Any] | dict[str, Any] = (),
) -> tuple[list[dict[str, Any]], float]:
    """Execute a SQL query and return (rows, execution_ms)."""
    start = time.perf_counter()
    cursor = conn.execute(sql, params)
    rows = rows_to_dicts(cursor.fetchall())
    elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
    return rows, elapsed_ms


def build_pagination(total: int, page: int, page_size: int) -> dict[str, int]:
    """Build standard pagination metadata."""
    total_pages = max(1, (total + page_size - 1) // page_size) if total > 0 else 0
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }
