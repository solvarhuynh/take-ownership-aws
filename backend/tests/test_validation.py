"""API regression tests for strict numeric input, before domain validation."""

from fastapi.testclient import TestClient
import pytest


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
