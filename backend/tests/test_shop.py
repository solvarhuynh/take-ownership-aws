"""Pytest unit and API tests for shipping, stock, products, orders, and seed reset."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient
import pytest

from backend.app.db import SEED_DIR, make_engine, reset_and_seed
from backend.app.main import create_app
from backend.app.rules import (
    DomainValidationError,
    StockError,
    calculate_order_totals,
    calculate_shipping,
    validate_battery_for_category,
    validate_customer_details,
    validate_product_payload,
    validate_stock_and_prepare_lines,
)


class TestShippingRules:
    def test_shipping_under_threshold_charges_30000(self):
        assert calculate_shipping(190_000) == 30_000
        assert calculate_shipping(499_999) == 30_000

    def test_shipping_at_or_above_500000_is_free(self):
        assert calculate_shipping(500_000) == 0
        assert calculate_shipping(14_900_000) == 0

    def test_order_totals_combine_subtotal_and_shipping(self):
        subtotal, shipping, total = calculate_order_totals(
            [{"unit_price": 190_000, "quantity": 2}]
        )
        assert subtotal == 380_000
        assert shipping == 30_000
        assert total == 410_000

        subtotal_free, shipping_free, total_free = calculate_order_totals(
            [{"unit_price": 190_000, "quantity": 3}]
        )
        assert subtotal_free == 570_000
        assert shipping_free == 0
        assert total_free == 570_000


class TestStockAndProductRules:
    def test_sold_out_product_cannot_be_bought(self):
        products = {
            "d03": {"id": "d03", "name": "Dell XPS 13", "price": 7_500_000, "stock": 0}
        }
        with pytest.raises(StockError, match="sold out"):
            validate_stock_and_prepare_lines(
                [{"product_id": "d03", "quantity": 1}], products
            )

    def test_quantity_above_stock_cannot_be_bought_even_across_duplicate_lines(self):
        products = {
            "d01": {"id": "d01", "name": "MacBook Air M1", "price": 14_900_000, "stock": 4}
        }
        with pytest.raises(StockError, match="only 4 in stock"):
            validate_stock_and_prepare_lines(
                [{"product_id": "d01", "quantity": 5}], products
            )

        with pytest.raises(StockError, match="only 4 in stock"):
            validate_stock_and_prepare_lines(
                [
                    {"product_id": "d01", "quantity": 3},
                    {"product_id": "d01", "quantity": 2},
                ],
                products,
            )

    def test_valid_order_prepares_lines_and_decrements_stock(self):
        products = {
            "d01": {"id": "d01", "name": "MacBook Air M1", "price": 14_900_000, "stock": 4}
        }
        lines, updated_stocks = validate_stock_and_prepare_lines(
            [{"product_id": "d01", "quantity": 3}], products
        )
        assert len(lines) == 1
        assert lines[0]["line_total"] == 44_700_000
        assert updated_stocks["d01"] == 1

    def test_battery_rules_by_category(self):
        assert validate_battery_for_category("laptop", 88) == 88
        assert validate_battery_for_category("phu-kien", None) is None

        with pytest.raises(DomainValidationError):
            validate_battery_for_category("laptop", None)
        with pytest.raises(DomainValidationError):
            validate_battery_for_category("dien-thoai", 105)
        with pytest.raises(DomainValidationError):
            validate_battery_for_category("phu-kien", 90)

    def test_customer_phone_and_email_validation(self):
        valid = validate_customer_details(
            name="Le Van C",
            phone="0912345678",
            email="levanc@domain.com",
            address="10 Hai Ba Trung",
        )
        assert valid["customer_phone"] == "0912345678"

        with pytest.raises(DomainValidationError):
            validate_customer_details(
                name="",
                phone="0912345678",
                email="levanc@domain.com",
                address="10 Hai Ba Trung",
            )
        with pytest.raises(DomainValidationError, match="10 digits"):
            validate_customer_details(
                name="Le Van C",
                phone="12345",
                email="levanc@domain.com",
                address="10 Hai Ba Trung",
            )
        with pytest.raises(DomainValidationError, match="Email"):
            validate_customer_details(
                name="Le Van C",
                phone="0912345678",
                email="bad-email",
                address="10 Hai Ba Trung",
            )

    def test_product_photo_must_exist_in_seed_images_or_be_none(self):
        no_photo = validate_product_payload(
            name="ThinkPad X1",
            category="laptop",
            grade="A",
            battery=91,
            price=12_000_000,
            stock=2,
            description="Clean unit",
            image=None,
            seed_dir=SEED_DIR,
        )
        assert no_photo["image"] is None

        with pytest.raises(DomainValidationError):
            validate_product_payload(
                name="ThinkPad X1",
                category="laptop",
                grade="A",
                battery=91,
                price=12_000_000,
                stock=2,
                description="Clean unit",
                image="images/does-not-exist.jpg",
                seed_dir=SEED_DIR,
            )


class TestShopApiIntegration:
    def test_auto_seeds_ten_sample_products_and_filters_correctly(self, client: TestClient):
        res = client.get("/api/products")
        assert res.status_code == 200
        products = res.json()
        assert len(products) == 10

        # Case-insensitive search
        search_res = client.get("/api/products", params={"search": "macbook"})
        assert len(search_res.json()) == 1
        assert search_res.json()[0]["id"] == "d01"

        # Category + grade filter
        filtered = client.get(
            "/api/products", params={"category": "dien-thoai", "grade": "Parts"}
        ).json()
        assert len(filtered) == 1
        assert filtered[0]["id"] == "d06"

        # Price sort ascending
        sorted_price = client.get("/api/products", params={"sort": "price_asc"}).json()
        prices = [p["price"] for p in sorted_price]
        assert prices == sorted(prices)

    def test_checkout_lowers_stock_computes_shipping_and_cancellation_restores_stock(
        self, client: TestClient
    ):
        # 1x USB-C Charger (190,000 VND) -> +30,000 VND shipping = 220,000 VND
        order_res = client.post(
            "/api/orders",
            json={
                "customer_name": "Pham Minh D",
                "customer_phone": "0987654321",
                "customer_email": "minhd@example.com",
                "customer_address": "88 Nguyen Thi Minh Khai, HCMC",
                "lines": [{"product_id": "d09", "quantity": 1}],
            },
        )
        assert order_res.status_code == 201
        order = order_res.json()
        assert order["subtotal"] == 190_000
        assert order["shipping_fee"] == 30_000
        assert order["total"] == 220_000
        assert order["status"] == "New"

        # Stock of d09 dropped from 30 to 29
        prod_after = client.get("/api/products/d09").json()
        assert prod_after["stock"] == 29

        # Lookup by phone returns the order
        lookup = client.get("/api/orders/lookup", params={"phone": "0987654321"}).json()
        assert len(lookup) == 1
        assert lookup[0]["order_code"] == order["order_code"]

        # Admin overview counts revenue
        overview = client.get("/api/admin/overview").json()
        assert overview["revenue"] == 220_000
        assert overview["order_count"] == 1

        # Cancel order -> stock returns to 30 and revenue becomes 0
        cancel_res = client.patch(
            f"/api/orders/{order['order_code']}/status", json={"status": "Cancelled"}
        )
        assert cancel_res.status_code == 200
        assert cancel_res.json()["status"] == "Cancelled"
        assert client.get("/api/products/d09").json()["stock"] == 30
        assert client.get("/api/admin/overview").json()["revenue"] == 0

    def test_admin_add_edit_delete_product_and_seed_reset(
        self, client: TestClient, tmp_path: Path
    ):
        create_res = client.post(
            "/api/products",
            json={
                "name": "iPad Mini 6",
                "category": "may-tinh-bang",
                "grade": "B",
                "battery": 90,
                "price": 8_200_000,
                "stock": 2,
                "description": "64 GB Wi-Fi",
                "image": None,
            },
        )
        assert create_res.status_code == 201
        created = create_res.json()
        assert created["id"] == "d11"

        update_res = client.put(
            f"/api/products/{created['id']}",
            json={
                "name": "iPad Mini 6 Updated",
                "category": "may-tinh-bang",
                "grade": "A",
                "battery": 94,
                "price": 8_500_000,
                "stock": 5,
                "description": "64 GB Wi-Fi Like New",
                "image": "images/ipad-9th-generation.jpg",
            },
        )
        assert update_res.status_code == 200
        assert update_res.json()["grade"] == "A"
        assert update_res.json()["battery"] == 94

        del_res = client.delete(f"/api/products/{created['id']}")
        assert del_res.status_code == 204
        assert client.get(f"/api/products/{created['id']}").status_code == 404

        # Reset via seed helper restores exact 10 products and clears orders
        engine = make_engine(tmp_path / "pytest_shop.db")
        reset_and_seed(engine)
        engine.dispose()

        assert len(client.get("/api/products").json()) == 10
        assert len(client.get("/api/orders").json()) == 0

    def test_quick_filters_newest_first_orders_and_edge_cases(self, client: TestClient):
        # Quick filters: in_stock & min_battery
        in_stock_items = client.get("/api/products", params={"in_stock": "true"}).json()
        assert all(p["stock"] > 0 for p in in_stock_items)
        assert len(in_stock_items) == 8

        high_battery = client.get("/api/products", params={"min_battery": 85}).json()
        assert all(p["battery"] is not None and p["battery"] >= 85 for p in high_battery)
        assert len(high_battery) == 5

        # Buying sold-out product or above stock returns 400 and leaves stock untouched
        sold_out_res = client.post(
            "/api/orders",
            json={
                "customer_name": "Nguyen A",
                "customer_phone": "0901234567",
                "customer_email": "a@example.com",
                "customer_address": "HCMC",
                "lines": [{"product_id": "d03", "quantity": 1}],
            },
        )
        assert sold_out_res.status_code == 400

        over_stock_res = client.post(
            "/api/orders",
            json={
                "customer_name": "Nguyen A",
                "customer_phone": "0901234567",
                "customer_email": "a@example.com",
                "customer_address": "HCMC",
                "lines": [{"product_id": "d01", "quantity": 99}],
            },
        )
        assert over_stock_res.status_code == 400
        assert client.get("/api/products/d01").json()["stock"] == 4

        # Two orders created -> GET /api/orders returns newest first
        first = client.post(
            "/api/orders",
            json={
                "customer_name": "Khach Mot",
                "customer_phone": "0901111111",
                "customer_email": "mot@example.com",
                "customer_address": "Q1",
                "lines": [{"product_id": "d09", "quantity": 1}],
            },
        ).json()
        second = client.post(
            "/api/orders",
            json={
                "customer_name": "Khach Hai",
                "customer_phone": "0902222222",
                "customer_email": "hai@example.com",
                "customer_address": "Q3",
                "lines": [{"product_id": "d09", "quantity": 1}],
            },
        ).json()
        listed = client.get("/api/orders").json()
        assert [o["order_code"] for o in listed[:2]] == [second["order_code"], first["order_code"]]

        # Reopening a cancelled order is rejected
        client.patch(f"/api/orders/{first['order_code']}/status", json={"status": "Cancelled"})
        reopen = client.patch(f"/api/orders/{first['order_code']}/status", json={"status": "New"})
        assert reopen.status_code == 400

        # Deleting a product previously ordered keeps historical orders readable
        assert client.delete("/api/products/d09").status_code == 204
        assert len(client.get("/api/orders").json()) == 2

    def test_security_pii_redaction_id_non_reuse_zero_subtotal_and_ascii_phone(
        self, client: TestClient
    ):
        # 1. Non-ASCII Unicode digits in phone number are rejected
        with pytest.raises(DomainValidationError):
            validate_customer_details(
                name="Nguyen B",
                phone="0١٢٣٤٥٦٧٨٩",
                email="b@example.com",
                address="Q1",
            )

        # 2. Zero-price item order below 500k still incurs standard 30,000 VND shipping
        assert calculate_shipping(0) == 30_000
        d11 = client.post(
            "/api/products",
            json={
                "name": "Cap tang kem",
                "category": "phu-kien",
                "grade": "A",
                "battery": None,
                "price": 0,
                "stock": 2,
                "description": "",
                "image": None,
            },
        ).json()
        assert d11["id"] == "d11"

        order = client.post(
            "/api/orders",
            json={
                "customer_name": "Tran C",
                "customer_phone": "0903333333",
                "customer_email": "c@example.com",
                "customer_address": "123 Le Duan",
                "lines": [{"product_id": "d11", "quantity": 1}],
            },
        ).json()
        assert order["subtotal"] == 0
        assert order["shipping_fee"] == 30_000
        assert order["total"] == 30_000
        assert len(order["order_code"].split("-")[-1]) == 8

        # 3. Public lookup and confirmation endpoints do not leak customer PII
        public_by_code = client.get(f"/api/orders/{order['order_code']}").json()
        assert "customer_email" not in public_by_code
        assert "customer_address" not in public_by_code
        assert "customer_phone" not in public_by_code

        public_lookup = client.get(
            "/api/orders/lookup", params={"phone": "0903333333"}
        ).json()
        assert len(public_lookup) == 1
        assert "customer_address" not in public_lookup[0]

        # 4. Delete d11, create new product -> gets d12 (never reuses d11); cancelling old order won't touch d12
        assert client.delete("/api/products/d11").status_code == 204
        d12 = client.post(
            "/api/products",
            json={
                "name": "Sac moi",
                "category": "phu-kien",
                "grade": "A",
                "battery": None,
                "price": 150_000,
                "stock": 5,
                "description": "",
                "image": None,
            },
        ).json()
        assert d12["id"] == "d12"

        client.patch(f"/api/orders/{order['order_code']}/status", json={"status": "Cancelled"})
        assert client.get("/api/products/d12").json()["stock"] == 5

    def test_restart_preserves_product_changes_and_order_snapshots(self, tmp_path: Path):
        db_path = tmp_path / "persistence.db"
        with TestClient(create_app(db_path)) as first:
            product = first.get("/api/products/d09").json()
            product.pop("id")
            product.update(name="Saved product name", price=210_000, stock=5)
            assert first.put("/api/products/d09", json=product).status_code == 200
            placed = first.post(
                "/api/orders",
                json={
                    "customer_name": "Persistence customer",
                    "customer_phone": "0901234567",
                    "customer_email": "persistence@example.com",
                    "customer_address": "123 Test Street",
                    "lines": [{"product_id": "d09", "quantity": 2}],
                },
            )
            assert placed.status_code == 201
            order = placed.json()
            assert order["subtotal"] == 420_000
            assert order["total"] == 450_000
            product.update(name="Renamed after purchase", price=220_000, stock=3)
            assert first.put("/api/products/d09", json=product).status_code == 200
            assert first.delete("/api/products/d10").status_code == 204
            saved_products = first.get("/api/products").json()
            assert len(saved_products) == 9

        with TestClient(create_app(db_path)) as restarted:
            assert restarted.get("/api/products").json() == saved_products
            assert restarted.get("/api/orders").json() == [order]
            historical = restarted.get(f"/api/orders/{order['order_code']}").json()
            assert historical["lines"][0]["product_name"] == "Saved product name"
            assert historical["lines"][0]["unit_price"] == 210_000
            assert historical["lines"][0]["quantity"] == 2
            cancelled = restarted.patch(
                f"/api/orders/{order['order_code']}/status", json={"status": "Cancelled"}
            )
            assert cancelled.status_code == 200
            assert restarted.get("/api/products/d09").json()["stock"] == 5

    def test_chat_assistant_env_config_fallback_and_gemini_mode(
        self, client: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ):
        from backend.app import chat as chat_mod

        empty_env = tmp_path / ".env"
        empty_env.write_text("GEMINI_API_KEY=\nGEMINI_MODEL=gemini-2.5-flash\n", encoding="utf-8")
        monkeypatch.setattr(chat_mod, "ENV_FILE", empty_env)
        monkeypatch.delenv("GEMINI_API_KEY", raising=False)

        # Blank messages are rejected cleanly
        bad = client.post("/api/chat", json={"message": "   ", "lang": "vi"})
        assert bad.status_code == 400

        # Without an API key, assistant replies from live SQLite catalog with zero exclamation marks
        laptop_res = client.post(
            "/api/chat",
            json={"message": "Tư vấn laptop MacBook còn hàng", "history": [], "lang": "vi"},
        )
        assert laptop_res.status_code == 200
        body = laptop_res.json()
        assert body["mode"] == "local"
        assert "MacBook Air M1" in body["reply"]
        assert "!" not in body["reply"]
        assert any(p["id"] == "d01" for p in body["suggested_products"])

        # Shipping policy query in English
        ship_res = client.post(
            "/api/chat",
            json={"message": "What is the shipping fee?", "history": [], "lang": "en"},
        )
        assert ship_res.status_code == 200
        assert "500.000 ₫" in ship_res.json()["reply"]
        assert "30.000 ₫" in ship_res.json()["reply"]

        # Live .env key pickup + Gemini response sanitization (no restart needed)
        key_env = tmp_path / ".env"
        key_env.write_text('GEMINI_API_KEY="AIzaTestKey123"\nGEMINI_MODEL=gemini-2.5-flash\n', encoding="utf-8")
        monkeypatch.setattr(
            chat_mod,
            "_call_gemini_api",
            lambda **kwargs: "Bạn nên xem iPhone 13 Pro giá 13.500.000 ₫!",
        )
        gemini_res = client.post(
            "/api/chat",
            json={"message": "Tư vấn điện thoại", "history": [], "lang": "vi"},
        )
        assert gemini_res.status_code == 200
        gbody = gemini_res.json()
        assert gbody["mode"] == "gemini"
        assert "iPhone 13 Pro" in gbody["reply"]
        assert "!" not in gbody["reply"]
        assert any(p["id"] == "d04" for p in gbody["suggested_products"])
