"""Product information must survive edits/restarts without changing catalog identity."""

from copy import deepcopy

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import delete, select, update

from backend.app.db import init_db, load_seed_payload, reset_and_seed
from backend.app.main import create_app
from backend.app.models import order_lines_table, orders_table, product_details_table, products_table


DETAILS = {
    "overview": {"vi": "  Cấu hình đã xác nhận.  ", "en": "Verified configuration."},
    "note": {"vi": "Không kèm bộ sạc.", "en": "Charger not included."},
    "specifications": [{"label": " RAM ", "value": " 16 GB ", "label_en": "Memory", "value_en": "16 GB"}],
    "sources": [{"label": "Manufacturer", "url": "https://example.com/specifications"}],
}


def product_body(product):
    return {key: product[key] for key in ("name", "category", "grade", "battery", "price", "stock", "image", "description")}


def test_curated_details_match_seed_without_changing_it(client):
    products = client.get("/api/products").json()
    seed_products = load_seed_payload()["products"]
    assert len(products) == len(seed_products) == 10
    for product, seed_product in zip(products, seed_products, strict=True):
        assert {key: product[key] for key in seed_product} == seed_product
        details = product["details"]
        assert details["overview"]["vi"] and details["overview"]["en"]
        assert details["specifications"]
        assert client.get(f"/api/products/{product['id']}").json()["details"] == details
    # These listings do not identify a generation or exact CPU/display variant.
    for product_id in ("d02", "d03"):
        details = next(p["details"] for p in products if p["id"] == product_id)
        assert len(details["specifications"]) == 4
        assert "confirm" in details["note"]["en"]
    parts = next(p["details"] for p in products if p["id"] == "d06")
    assert "parts" in parts["overview"]["en"]


def test_details_create_edit_preserve_clear_and_restart(tmp_path):
    db_path = tmp_path / "catalog.db"
    with TestClient(create_app(db_path)) as client:
        base = product_body(client.get("/api/products/d01").json())
        created = client.post("/api/products", json={**base, "name": "Custom laptop", "details": DETAILS})
        assert created.status_code == 201
        product = created.json()
        product_id = product["id"]
        expected = product["details"]
        assert expected["overview"]["vi"] == "Cấu hình đã xác nhận."
        assert expected["specifications"][0]["label"] == "RAM"
        assert expected["specifications"][0]["value"] == "16 GB"
        assert client.put(f"/api/products/{product_id}", json={**product_body(product), "stock": 2}).json()["details"] == expected
        # Admin edits on an original sample must also survive startup/backfill.
        assert client.put("/api/products/d01", json={**base, "details": DETAILS}).status_code == 200

    with TestClient(create_app(db_path)) as client:
        product = client.get(f"/api/products/{product_id}").json()
        assert product["stock"] == 2 and product["details"] == expected
        assert client.get("/api/products/d01").json()["details"] == expected
        assert client.put("/api/products/d01", json={**base, "details": None}).json()["details"] is None

    with TestClient(create_app(db_path)) as client:
        assert client.get("/api/products/d01").json()["details"] is None
        assert client.get(f"/api/products/{product_id}").json()["details"] == expected


def test_existing_database_gains_details_without_resetting_orders_or_products(client):
    engine = client.app.state.engine
    order = client.post("/api/orders", json={
        "customer_name": "Existing customer", "customer_phone": "0901234567",
        "customer_email": "customer@example.com", "customer_address": "12 Le Loi",
        "lines": [{"product_id": "d01", "quantity": 1}],
    })
    assert order.status_code == 201
    tables = (products_table, orders_table, order_lines_table)
    with engine.connect() as conn:
        before = [conn.execute(select(table)).all() for table in tables]
    # An old database has the original tables but no product_details table.
    product_details_table.drop(engine)
    init_db(engine)
    init_db(engine)
    with engine.connect() as conn:
        after = [conn.execute(select(table)).all() for table in tables]
        assert len(conn.execute(select(product_details_table)).all()) == 10
    assert after == before
    assert client.get("/api/products/d01").json()["details"]["specifications"]


@pytest.mark.parametrize("changed_field,new_value", [
    ("name", "Another model"), ("category", "dien-thoai"), ("description", "Another configuration"),
])
def test_backfill_requires_product_identity_not_only_seed_id(client, changed_field, new_value):
    engine = client.app.state.engine
    with engine.begin() as conn:
        conn.execute(delete(product_details_table).where(product_details_table.c.product_id == "d01"))
        conn.execute(update(products_table).where(products_table.c.id == "d01").values(**{changed_field: new_value}))
    init_db(engine)
    assert client.get("/api/products/d01").json()["details"] is None


def test_delete_cleans_details_and_reused_id_gets_no_stale_content(client):
    assert client.delete("/api/products/d10").status_code == 204
    engine = client.app.state.engine
    with engine.connect() as conn:
        assert conn.execute(select(product_details_table).where(product_details_table.c.product_id == "d10")).first() is None
    base = product_body(client.get("/api/products/d09").json())
    product = client.post("/api/products", json={**base, "name": "Another accessory"}).json()
    assert product["id"] == "d10"
    init_db(engine)
    assert client.get("/api/products/d10").json()["details"] is None


def test_reset_restores_curated_catalog_and_removes_admin_edits(client):
    original = client.get("/api/products/d01").json()
    client.put("/api/products/d01", json={**product_body(original), "details": DETAILS})
    client.post("/api/products", json={**product_body(original), "name": "Custom", "details": DETAILS})
    reset_and_seed(client.app.state.engine)
    assert len(client.get("/api/products").json()) == 10
    assert client.get("/api/products/d01").json() == original


@pytest.mark.parametrize("field,value", [
    ("specifications", [{"label": " ", "value": "8 GB"}]),
    ("specifications", [{"label": "RAM", "value": ""}]),
    ("specifications", [{"label": "RAM", "value": "8 GB"}, {"label": " ram ", "value": "16 GB"}]),
    ("specifications", [{"label": "RAM", "value": "x" * 201}]),
    ("specifications", [{"label": f"Row {i}", "value": "value"} for i in range(41)]),
    ("sources", [{"label": "Unsafe", "url": "javascript:alert(1)"}]),
    ("sources", [{"label": "Unsafe", "url": "file:///etc/passwd"}]),
    ("sources", [{"label": "Source", "url": "https://example.com"}] * 6),
    ("overview", {"vi": "x" * 2001}),
])
def test_invalid_details_reject_entire_write_without_partial_updates(client, field, value):
    original = client.get("/api/products/d01").json()
    details = deepcopy(DETAILS)
    details[field] = value
    response = client.put("/api/products/d01", json={**product_body(original), "name": "Must not change", "details": details})
    assert response.status_code == 422
    assert client.get("/api/products/d01").json() == original
    response = client.post("/api/products", json={**product_body(original), "details": details})
    assert response.status_code == 422
    assert len(client.get("/api/products").json()) == 10
