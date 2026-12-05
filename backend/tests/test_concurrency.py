"""Deterministic inventory regressions using separate apps and SQLite pools."""

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Event

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import event

from backend.app import routes
from backend.app.main import create_app
from backend.app.models import order_lines_table, products_table


@pytest.fixture()
def clients(client: TestClient, tmp_path: Path):
    # Independent engines rule out a lock that protects only one app instance.
    with TestClient(create_app(tmp_path / "pytest_shop.db")) as second:
        yield client, second


def order_payload(product_id: str = "d09") -> dict:
    return {
        "customer_name": "Concurrent customer",
        "customer_phone": "0901234567",
        "customer_email": "concurrent@example.com",
        "customer_address": "123 Test Street",
        "lines": [{"product_id": product_id, "quantity": 1}],
    }


def set_stock(client: TestClient, product_id: str, stock: int) -> None:
    product = client.get(f"/api/products/{product_id}").json()
    product.pop("id")
    response = client.put(f"/api/products/{product_id}", json={**product, "stock": stock})
    assert response.status_code == 200


def competing_requests(
    clients, monkeypatch, gate_name, first_request, second_request, *, finish_first=False
):
    """Pause a validated read until the competing connection tries to write.

    With finish_first, also delay the competitor's stock read/write until the
    first request commits. This exposes a stale cancellation decision without
    sleeps, and still works when the competitor waits before reading anything.
    """
    first, second = clients
    first_paused, second_ready, first_finished = Event(), Event(), Event()
    original = getattr(routes, gate_name)

    def pause_first(*args, **kwargs):
        result = original(*args, **kwargs)
        if not first_paused.is_set():
            first_paused.set()
            assert second_ready.wait(3), "Competing request did not reach the database"
        return result

    def coordinate_second(conn, cursor, statement, parameters, context, executemany):
        if second_ready.is_set():
            return
        compiled = context.compiled.statement if context.compiled is not None else None
        reads_stock = (
            finish_first
            and getattr(compiled, "is_select", False)
            and any(table is products_table for table in compiled.get_final_froms())
        )
        if context.isinsert or context.isupdate or context.isdelete or reads_stock:
            second_ready.set()
            if finish_first:
                assert first_finished.wait(3), "First request did not finish"

    def run_first():
        try:
            return first_request(first)
        finally:
            first_finished.set()

    monkeypatch.setattr(routes, gate_name, pause_first)
    engine = second.app.state.engine
    event.listen(engine, "before_cursor_execute", coordinate_second)
    try:
        with ThreadPoolExecutor(max_workers=2) as pool:
            first_future = pool.submit(run_first)
            assert first_paused.wait(3), "First request did not reach its validated read"
            second_future = pool.submit(second_request, second)
            return first_future.result(timeout=10), second_future.result(timeout=10)
    finally:
        event.remove(engine, "before_cursor_execute", coordinate_second)


def test_competing_checkouts_cannot_sell_the_last_unit_twice(clients, monkeypatch):
    first, _ = clients
    set_stock(first, "d10", 1)
    purchase = lambda client: client.post("/api/orders", json=order_payload("d10"))

    responses = competing_requests(
        clients, monkeypatch, "validate_stock_and_prepare_lines", purchase, purchase
    )

    assert sorted(response.status_code for response in responses) == [201, 400]
    assert first.get("/api/products/d10").json()["stock"] == 0
    orders = first.get("/api/orders").json()
    assert len(orders) == 1
    assert orders[0]["lines"][0]["quantity"] == 1


def test_competing_cancellations_restore_stock_once(clients, monkeypatch):
    first, _ = clients
    order = first.post("/api/orders", json=order_payload()).json()
    cancel = lambda client: client.patch(
        f"/api/orders/{order['order_code']}/status", json={"status": "Cancelled"}
    )

    responses = competing_requests(
        clients, monkeypatch, "validate_status_transition", cancel, cancel, finish_first=True
    )

    assert [response.status_code for response in responses] == [200, 200]
    assert first.get("/api/products/d09").json()["stock"] == 30
    assert first.get(f"/api/orders/{order['order_code']}").json()["status"] == "Cancelled"
    assert first.get("/api/admin/overview").json()["revenue"] == 0


def test_checkout_and_cancellation_preserve_both_stock_changes(clients, monkeypatch):
    first, _ = clients
    set_stock(first, "d10", 2)
    old_order = first.post("/api/orders", json=order_payload("d10")).json()

    responses = competing_requests(
        clients,
        monkeypatch,
        "validate_stock_and_prepare_lines",
        lambda client: client.post("/api/orders", json=order_payload("d10")),
        lambda client: client.patch(
            f"/api/orders/{old_order['order_code']}/status", json={"status": "Cancelled"}
        ),
    )

    assert [response.status_code for response in responses] == [201, 200]
    assert first.get("/api/products/d10").json()["stock"] == 1
    assert sorted(order["status"] for order in first.get("/api/orders").json()) == ["Cancelled", "New"]


def test_competing_status_change_cannot_reopen_cancelled_order(clients, monkeypatch):
    first, _ = clients
    order = first.post("/api/orders", json=order_payload()).json()
    url = f"/api/orders/{order['order_code']}/status"

    responses = competing_requests(
        clients,
        monkeypatch,
        "validate_status_transition",
        lambda client: client.patch(url, json={"status": "Cancelled"}),
        lambda client: client.patch(url, json={"status": "Shipping"}),
        finish_first=True,
    )

    assert [response.status_code for response in responses] == [200, 400]
    assert first.get(f"/api/orders/{order['order_code']}").json()["status"] == "Cancelled"
    assert first.get("/api/products/d09").json()["stock"] == 30


def test_competing_product_creation_allocates_distinct_ids(clients, monkeypatch):
    first, _ = clients
    payload = {"name": "New accessory", "category": "phu-kien", "grade": "A", "price": 0, "stock": 1}
    create = lambda client: client.post("/api/products", json=payload)

    responses = competing_requests(clients, monkeypatch, "_next_product_id", create, create)

    assert [response.status_code for response in responses] == [201, 201]
    assert {response.json()["id"] for response in responses} == {"d11", "d12"}
    assert len(first.get("/api/products").json()) == 12


def test_failed_order_write_rolls_back_stock_and_order(client: TestClient):
    def fail_line_insert(conn, cursor, statement, parameters, context, executemany):
        if context.isinsert and context.compiled.statement.table is order_lines_table:
            raise RuntimeError("Simulated order line write failure")

    engine = client.app.state.engine
    payload = order_payload()
    payload["lines"].append({"product_id": "d01", "quantity": 2})
    event.listen(engine, "after_cursor_execute", fail_line_insert)
    try:
        with pytest.raises(RuntimeError, match="Simulated order line write failure"):
            client.post("/api/orders", json=payload)
    finally:
        event.remove(engine, "after_cursor_execute", fail_line_insert)

    assert client.get("/api/orders").json() == []
    assert client.get("/api/products/d09").json()["stock"] == 30
    assert client.get("/api/products/d01").json()["stock"] == 4
