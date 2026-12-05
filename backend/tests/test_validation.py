"""API regressions for numeric types, storage boundaries, and product photos."""

from fastapi.testclient import TestClient
import pytest


SQLITE_MAX_INTEGER = 2**63 - 1


def _accessory_payload(**overrides) -> dict:
    return {
        "name": "Boundary accessory",
        "category": "phu-kien",
        "grade": "A",
        "battery": None,
        "price": 100_000,
        "stock": 2,
        **overrides,
    }


def _order_payload(lines: list[dict]) -> dict:
    return {
        "customer_name": "Boundary customer",
        "customer_phone": "0901234567",
        "customer_email": "boundary@example.com",
        "customer_address": "123 Test Street",
        "lines": lines,
    }


@pytest.mark.parametrize("method", ["post", "put"])
@pytest.mark.parametrize("field", ["battery", "price", "stock"])
@pytest.mark.parametrize("invalid_value", [True, False, "1", 1.0])
def test_product_numbers_reject_non_integer_json_types(
    client: TestClient, method: str, field: str, invalid_value: object
):
    original = client.get("/api/products/d01").json()
    payload = {
        "name": "Strict numeric laptop",
        "category": "laptop",
        "grade": "A",
        "battery": 90,
        "price": 100_000,
        "stock": 2,
        field: invalid_value,
    }
    url = "/api/products" if method == "post" else "/api/products/d01"
    response = client.request(method, url, json=payload)

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", field]
    assert client.get("/api/products/d01").json() == original
    assert len(client.get("/api/products").json()) == 10


@pytest.mark.parametrize("invalid_value", [True, False, "1", 1.0])
def test_order_quantity_rejects_non_integer_json_types(
    client: TestClient, invalid_value: object
):
    response = client.post(
        "/api/orders",
        json={
            "customer_name": "Numeric validation",
            "customer_phone": "0901234567",
            "customer_email": "validation@example.com",
            "customer_address": "123 Test Street",
            "lines": [{"product_id": "d09", "quantity": invalid_value}],
        },
    )

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "lines", 0, "quantity"]
    assert client.get("/api/orders").json() == []
    assert client.get("/api/products/d09").json()["stock"] == 30


@pytest.mark.parametrize("method", ["post", "put"])
@pytest.mark.parametrize("field", ["price", "stock"])
def test_product_numbers_outside_sqlite_range_are_rejected(client, method, field):
    before = client.get("/api/products").json()
    url = "/api/products" if method == "post" else "/api/products/d09"

    response = client.request(
        method, url, json=_accessory_payload(**{field: SQLITE_MAX_INTEGER + 1})
    )

    assert response.status_code == 400
    assert client.get("/api/products").json() == before


@pytest.mark.parametrize(
    ("price", "quantity"),
    [(SQLITE_MAX_INTEGER, 1), (1, SQLITE_MAX_INTEGER), (0, SQLITE_MAX_INTEGER)],
)
def test_largest_storable_order_values_remain_valid(client, price, quantity):
    created = client.post(
        "/api/products", json=_accessory_payload(price=price, stock=quantity)
    )
    assert created.status_code == 201
    product_id = created.json()["id"]

    placed = client.post(
        "/api/orders",
        json=_order_payload([{"product_id": product_id, "quantity": quantity}]),
    )
    assert placed.status_code == 201
    order = placed.json()
    subtotal = price * quantity
    assert order["subtotal"] == subtotal
    assert order["shipping_fee"] == (30_000 if subtotal < 500_000 else 0)
    assert order["total"] == subtotal + order["shipping_fee"]
    assert order["lines"][0]["line_total"] == subtotal
    assert client.get(f"/api/products/{product_id}").json()["stock"] == 0

    cancelled = client.patch(
        f"/api/orders/{order['order_code']}/status", json={"status": "Cancelled"}
    )
    assert cancelled.status_code == 200
    assert client.get(f"/api/products/{product_id}").json()["stock"] == quantity


@pytest.mark.parametrize("overflow", ["line_total", "subtotal"])
def test_order_amount_overflow_rejects_entire_cart(client, overflow):
    for product_id in ("d09", "d10"):
        updated = client.put(
            f"/api/products/{product_id}",
            json=_accessory_payload(price=2**62, stock=2),
        )
        assert updated.status_code == 200
    before = client.get("/api/products").json()
    lines = (
        [{"product_id": "d09", "quantity": 2}]
        if overflow == "line_total"
        else [
            {"product_id": "d09", "quantity": 1},
            {"product_id": "d10", "quantity": 1},
        ]
    )

    response = client.post("/api/orders", json=_order_payload(lines))

    assert response.status_code == 400
    assert client.get("/api/orders").json() == []
    assert client.get("/api/products").json() == before


def test_duplicate_lines_cannot_overflow_available_quantity(client):
    created = client.post(
        "/api/products", json=_accessory_payload(price=0, stock=SQLITE_MAX_INTEGER)
    )
    assert created.status_code == 201
    product_id = created.json()["id"]

    response = client.post(
        "/api/orders",
        json=_order_payload(
            [
                {"product_id": product_id, "quantity": SQLITE_MAX_INTEGER},
                {"product_id": product_id, "quantity": 1},
            ]
        ),
    )

    assert response.status_code == 400
    assert client.get("/api/orders").json() == []
    assert client.get(f"/api/products/{product_id}").json()["stock"] == SQLITE_MAX_INTEGER


def test_overview_sums_large_revenue_exactly_and_excludes_cancellations(client):
    created = client.post(
        "/api/products", json=_accessory_payload(price=SQLITE_MAX_INTEGER, stock=2)
    )
    assert created.status_code == 201
    orders = []
    for _ in range(2):
        placed = client.post(
            "/api/orders",
            json=_order_payload([{"product_id": created.json()["id"], "quantity": 1}]),
        )
        assert placed.status_code == 201
        orders.append(placed.json())

    overview = client.get("/api/admin/overview")
    assert overview.status_code == 200
    assert overview.json()["revenue"] == 2 * SQLITE_MAX_INTEGER
    assert overview.json()["order_count"] == 2

    cancelled = client.patch(
        f"/api/orders/{orders[0]['order_code']}/status", json={"status": "Cancelled"}
    )
    assert cancelled.status_code == 200
    assert client.get("/api/admin/overview").json()["revenue"] == SQLITE_MAX_INTEGER
    assert client.get("/api/admin/overview").json()["order_count"] == 2


def test_stock_restoration_overflow_rolls_back_all_lines_and_allows_retry(client):
    placed = client.post(
        "/api/orders",
        json=_order_payload(
            [{"product_id": "d09", "quantity": 1}, {"product_id": "d10", "quantity": 1}]
        ),
    )
    assert placed.status_code == 201
    order = placed.json()
    status_url = f"/api/orders/{order['order_code']}/status"
    updated = client.put(
        "/api/products/d10", json=_accessory_payload(stock=SQLITE_MAX_INTEGER)
    )
    assert updated.status_code == 200

    rejected = client.patch(status_url, json={"status": "Cancelled"})

    assert rejected.status_code == 400
    assert client.get("/api/products/d09").json()["stock"] == 29
    assert client.get("/api/products/d10").json()["stock"] == SQLITE_MAX_INTEGER
    assert client.get(f"/api/orders/{order['order_code']}").json()["status"] == "New"
    assert client.get("/api/admin/overview").json()["revenue"] == order["total"]

    assert client.put(
        "/api/products/d10", json=_accessory_payload(stock=SQLITE_MAX_INTEGER - 1)
    ).status_code == 200
    assert client.patch(status_url, json={"status": "Cancelled"}).status_code == 200
    assert client.patch(status_url, json={"status": "Cancelled"}).status_code == 200
    assert client.get("/api/products/d09").json()["stock"] == 30
    assert client.get("/api/products/d10").json()["stock"] == SQLITE_MAX_INTEGER


@pytest.mark.parametrize("method", ["post", "put"])
@pytest.mark.parametrize(
    "image",
    [
        "images/CREDITS.md",
        "images/\x00.jpg",
        "images/\\usb-c-charger-20w.jpg",
        "images/does-not-exist.jpg",
    ],
)
def test_invalid_photo_paths_are_rejected_without_mutation(client, method, image):
    before = client.get("/api/products").json()
    url = "/api/products" if method == "post" else "/api/products/d09"

    response = client.request(method, url, json=_accessory_payload(image=image))

    assert response.status_code == 400
    assert client.get("/api/products").json() == before


def test_every_photo_offered_by_metadata_is_accepted_and_served(client):
    images = client.get("/api/meta").json()["images"]
    assert len(images) == 10
    for image in images:
        updated = client.put("/api/products/d09", json=_accessory_payload(image=image))
        assert updated.status_code == 200
        assert updated.json()["image"] == image
        served = client.get(f"/{image}")
        assert served.status_code == 200
        assert served.headers["content-type"].startswith("image/")
