"""Import the small, curated catalog supplement without remote API calls."""

from __future__ import annotations

import json
from pathlib import Path

from sqlalchemy import Connection, insert, select

from backend.app.models import product_details_table, products_table
from backend.app.schemas import ProductDetails

CATALOG_FILE = Path(__file__).resolve().parents[1] / "data" / "product-details.json"


def import_product_details(conn: Connection) -> None:
    """Backfill matching sample identities, preserving all existing admin edits.

    A row with null content records an intentional clear and must not be imported
    again. Names, categories and descriptions must match, so a reused ID alone
    cannot attach another model's specifications to an unrelated product.
    """
    with CATALOG_FILE.open(encoding="utf-8") as catalog_file:
        catalog = json.load(catalog_file)
    existing_ids = set(conn.execute(select(product_details_table.c.product_id)).scalars())
    products = conn.execute(select(products_table)).mappings()
    for product in products:
        entry = catalog.get(product["id"])
        if not entry or product["id"] in existing_ids:
            continue
        if any(product[key] != entry[key] for key in ("name", "category", "description")):
            continue
        content = ProductDetails.model_validate(entry["details"]).model_dump(mode="json")
        conn.execute(insert(product_details_table).values(product_id=product["id"], content=content))
