"""Database setup and seed loading using SQLAlchemy Core (no raw SQL)."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
import json
import os
from pathlib import Path

from sqlalchemy import Connection, Engine, create_engine, delete, false, func, insert, select, update

from backend.app.catalog import import_product_details
from backend.app.models import (
    categories_table,
    grades_table,
    metadata,
    order_lines_table,
    orders_table,
    product_details_table,
    products_table,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
SEED_DIR = REPO_ROOT / "seed"
SEED_FILE = SEED_DIR / "seed-products.json"
DEFAULT_DB_PATH = REPO_ROOT / "backend" / "take_ownership.db"


def resolve_db_path(custom_path: str | Path | None = None) -> Path:
    """Resolve the SQLite file path from argument or environment variable."""
    if custom_path is not None:
        return Path(custom_path).resolve()
    env_path = os.environ.get("TAKE_OWNERSHIP_DB")
    if env_path:
        path = Path(env_path)
        return path.resolve() if path.is_absolute() else (REPO_ROOT / path).resolve()
    return DEFAULT_DB_PATH


def make_engine(db_path: str | Path | None = None) -> Engine:
    """Create a SQLAlchemy Engine backed by a single SQLite file."""
    resolved = resolve_db_path(db_path)
    resolved.parent.mkdir(parents=True, exist_ok=True)
    url = f"sqlite:///{resolved.as_posix()}"
    return create_engine(url, connect_args={"check_same_thread": False})


@contextmanager
def write_transaction(engine: Engine) -> Iterator[Connection]:
    """Reserve SQLite's writer before reading data that a write depends on.

    The sqlite3 legacy transaction mode does not begin a database transaction
    for SELECT, even inside engine.begin(). A no-row Core UPDATE starts the
    write transaction and acquires SQLite's writer reservation without changing
    any records. Other connections (including other app instances) must wait
    before reading stock, order status, or product IDs for their own writes.
    The reservation is released by the enclosing commit or rollback.
    """
    with engine.begin() as conn:
        conn.execute(
            update(products_table)
            .where(false())
            .values(stock=products_table.c.stock)
        )
        yield conn


def load_seed_payload(seed_file: Path = SEED_FILE) -> dict:
    """Read seed/seed-products.json."""
    with seed_file.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def init_db(engine: Engine, seed_file: Path = SEED_FILE) -> None:
    """Create tables if missing and seed sample data on a brand-new database."""
    metadata.create_all(engine)
    with write_transaction(engine) as conn:
        category_count = conn.execute(
            select(func.count()).select_from(categories_table)
        ).scalar_one()
        if category_count == 0:
            _insert_seed_records(conn, load_seed_payload(seed_file))
        import_product_details(conn)


def reset_and_seed(engine: Engine, seed_file: Path = SEED_FILE) -> None:
    """Reset the database to the sample data in seed/seed-products.json and delete every order."""
    metadata.create_all(engine)
    payload = load_seed_payload(seed_file)
    with write_transaction(engine) as conn:
        conn.execute(delete(order_lines_table))
        conn.execute(delete(orders_table))
        conn.execute(delete(product_details_table))
        conn.execute(delete(products_table))
        conn.execute(delete(grades_table))
        conn.execute(delete(categories_table))
        _insert_seed_records(conn, payload)
        import_product_details(conn)


def _insert_seed_records(conn, payload: dict) -> None:
    categories = payload.get("categories", [])
    grades = payload.get("grades", [])
    products = payload.get("products", [])

    if categories:
        conn.execute(insert(categories_table), categories)
    if grades:
        conn.execute(insert(grades_table), grades)
    if products:
        normalized_products = [
            {
                "id": item["id"],
                "name": item["name"],
                "category": item["category"],
                "grade": item["grade"],
                "battery": item.get("battery"),
                "price": item["price"],
                "stock": item["stock"],
                "image": item.get("image"),
                "description": item.get("description", ""),
            }
            for item in products
        ]
        conn.execute(insert(products_table), normalized_products)
