#!/opt/miniconda3/envs/gemini/bin/python
"""
Helper module to load, execute, and benchmark named SQL queries from db/analytics_queries.sql.
"""

from __future__ import annotations

import re
import sqlite3
import time
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
QUERIES_PATH = PROJECT_ROOT / "db" / "analytics_queries.sql"
DEFAULT_DB_PATH = PROJECT_ROOT / "db" / "olist.db"

_TAG_RE = re.compile(r"^--\s*@name:\s*([a-zA-Z0-9_]+)\s*$")


def load_queries(path: Path = QUERIES_PATH) -> dict[str, str]:
    """Parse `-- @name: <name>` blocks from analytics_queries.sql into a dict."""
    queries: dict[str, str] = {}
    current_name: str | None = None
    buffer: list[str] = []

    for line in path.read_text(encoding="utf-8").splitlines():
        match = _TAG_RE.match(line)
        if match:
            if current_name is not None:
                queries[current_name] = "\n".join(buffer).strip().rstrip(";")
            current_name = match.group(1)
            buffer = []
        elif current_name is not None:
            buffer.append(line)

    if current_name is not None:
        queries[current_name] = "\n".join(buffer).strip().rstrip(";")

    return queries


def run_query(
    conn: sqlite3.Connection,
    name: str,
    queries: dict[str, str] | None = None,
) -> tuple[list[dict[str, Any]], float, str]:
    """Execute a named query and return (rows_as_dicts, elapsed_ms, sql)."""
    qmap = queries or load_queries()
    if name not in qmap:
        raise KeyError(f"Unknown analytics query: {name}")
    sql = qmap[name]
    prev_factory = conn.row_factory
    conn.row_factory = sqlite3.Row
    try:
        t0 = time.perf_counter()
        rows = [dict(r) for r in conn.execute(sql).fetchall()]
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return rows, elapsed_ms, sql
    finally:
        conn.row_factory = prev_factory


def benchmark_all(db_path: Path = DEFAULT_DB_PATH) -> None:
    """Run every query in analytics_queries.sql and print timing + row counts."""
    queries = load_queries()
    conn = sqlite3.connect(db_path)
    try:
        print(f"Benchmarking {len(queries)} queries against {db_path}:")
        print("-" * 64)
        slow_queries: list[str] = []
        for name in queries:
            rows, elapsed_ms, _ = run_query(conn, name, queries)
            status = "OK" if elapsed_ms < 500.0 else "SLOW"
            if elapsed_ms >= 500.0:
                slow_queries.append(f"{name} ({elapsed_ms}ms)")
            print(f"  [{status}] {name:<30} {len(rows):>6} rows   {elapsed_ms:>7.2f} ms")
        print("-" * 64)
        if slow_queries:
            print(f"WARNING: Queries >= 500ms: {', '.join(slow_queries)}")
        else:
            print("All queries executed cleanly in < 500ms.")
    finally:
        conn.close()


if __name__ == "__main__":
    benchmark_all()
