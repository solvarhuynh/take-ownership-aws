"""Database setup and seed loading using SQLAlchemy Core (no raw SQL)."""

from __future__ import annotations

import json
import os
from pathlib import Path

from sqlalchemy import Engine, create_engine, delete, func, insert, select

from backend.app.models import (
    categories_table,
    grades_table,
    metadata,
    order_lines_table,
    orders_table,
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


def load_seed_payload(seed_file: Path = SEED_FILE) -> dict:
    """Read seed/seed-products.json."""
    with seed_file.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def init_db(engine: Engine, seed_file: Path = SEED_FILE) -> None:
    """Create tables if missing and seed sample data on a brand-new database."""
    metadata.create_all(engine)
    with engine.begin() as conn:
        category_count = conn.execute(
            select(func.count()).select_from(categories_table)
        ).scalar_one()
        if category_count == 0:
            _insert_seed_records(conn, load_seed_payload(seed_file))


def reset_and_seed(engine: Engine, seed_file: Path = SEED_FILE) -> None:
    """Reset the database to the sample data in seed/seed-products.json and delete every order."""
    metadata.create_all(engine)
    payload = load_seed_payload(seed_file)
    with engine.begin() as conn:
        conn.execute(delete(order_lines_table))
        conn.execute(delete(orders_table))
        conn.execute(delete(products_table))
        conn.execute(delete(grades_table))
        conn.execute(delete(categories_table))
        _insert_seed_records(conn, payload)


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
