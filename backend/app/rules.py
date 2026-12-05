"""Domain and business rules for shipping, stock, products, and checkout."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

FREE_SHIPPING_THRESHOLD = 500_000
STANDARD_SHIPPING_FEE = 30_000
MAX_SQLITE_INTEGER = 2**63 - 1
IMAGE_EXTENSIONS = frozenset({".jpg", ".jpeg", ".png", ".webp"})

CATEGORY_ALIASES: dict[str, str] = {
    "laptop": "laptop",
    "dien-thoai": "dien-thoai",
    "điện thoại": "dien-thoai",
    "phone": "dien-thoai",
    "may-tinh-bang": "may-tinh-bang",
    "máy tính bảng": "may-tinh-bang",
    "tablet": "may-tinh-bang",
    "phu-kien": "phu-kien",
    "phụ kiện": "phu-kien",
    "accessory": "phu-kien",
}

CATEGORY_INFO: list[dict[str, str]] = [
    {"slug": "laptop", "label": "Laptop", "name_vi": "Laptop"},
    {"slug": "dien-thoai", "label": "Phone", "name_vi": "Điện thoại"},
    {"slug": "may-tinh-bang", "label": "Tablet", "name_vi": "Máy tính bảng"},
    {"slug": "phu-kien", "label": "Accessory", "name_vi": "Phụ kiện"},
]

GRADE_ALIASES: dict[str, str] = {
    "a": "A",
    "b": "B",
    "c": "C",
    "parts": "Parts",
}

GRADE_INFO: list[dict[str, str]] = [
    {"code": "A", "meaning": "Like new", "name_vi": "Như mới"},
    {"code": "B", "meaning": "Light wear", "name_vi": "Trầy nhẹ"},
    {"code": "C", "meaning": "Visible wear", "name_vi": "Trầy rõ"},
    {"code": "Parts", "meaning": "For parts", "name_vi": "Lấy linh kiện"},
]

ORDER_STATUSES: tuple[str, ...] = ("New", "Shipping", "Completed", "Cancelled")

PHONE_PATTERN = re.compile(r"^0[0-9]{9}$")
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class DomainValidationError(ValueError):
    """Raised when a domain rule or validation check fails."""


class StockError(DomainValidationError):
    """Raised when requested stock is unavailable."""


def calculate_shipping(subtotal: int) -> int:
    """Calculate shipping fee in VND.

    Shipping is free from a 500,000 VND subtotal, otherwise 30,000 VND.
    """
    if subtotal < 0:
        raise DomainValidationError("Subtotal cannot be negative.")
    if subtotal >= FREE_SHIPPING_THRESHOLD:
        return 0
    return STANDARD_SHIPPING_FEE


def calculate_order_totals(line_items: list[dict[str, int]]) -> tuple[int, int, int]:
    """Compute (subtotal, shipping_fee, total) from validated line items."""
    if not line_items:
        raise DomainValidationError("Order must include at least one item.")
    subtotal = sum(item["unit_price"] * item["quantity"] for item in line_items)
    if subtotal > MAX_SQLITE_INTEGER:
        raise DomainValidationError("Order amount exceeds the supported limit.")
    shipping_fee = calculate_shipping(subtotal)
    total = subtotal + shipping_fee
    return subtotal, shipping_fee, total


def normalize_category(raw_category: str) -> str:
    """Normalize category slug or display label to canonical seed slug."""
    key = (raw_category or "").strip().casefold()
    if key not in CATEGORY_ALIASES:
        raise DomainValidationError(f"Invalid category: {raw_category}")
    return CATEGORY_ALIASES[key]


def normalize_grade(raw_grade: str) -> str:
    """Normalize condition grade code."""
    key = (raw_grade or "").strip().casefold()
    if key not in GRADE_ALIASES:
        raise DomainValidationError(f"Invalid condition grade: {raw_grade}")
    return GRADE_ALIASES[key]


def validate_battery_for_category(category_slug: str, battery: int | None) -> int | None:
    """Validate battery health rule by category.

    Battery (0..100 integer) is required for laptops, phones, and tablets;
    accessories have none (None).
    """
    if category_slug == "phu-kien":
        if battery is not None:
            raise DomainValidationError("Accessories do not have a battery percentage.")
        return None

    if battery is None or isinstance(battery, bool):
        raise DomainValidationError("Battery percentage (0 to 100) is required for this category.")
    if not isinstance(battery, int) or battery < 0 or battery > 100:
        raise DomainValidationError("Battery percentage must be an integer from 0 to 100.")
    return battery


def validate_stock_level(stock: int) -> int:
    """Validate that a stock level can be stored exactly in SQLite."""
    if (
        isinstance(stock, bool)
        or not isinstance(stock, int)
        or not 0 <= stock <= MAX_SQLITE_INTEGER
    ):
        raise DomainValidationError(
            f"Stock must be a non-negative integer no greater than {MAX_SQLITE_INTEGER}."
        )
    return stock


def validate_product_payload(
    *,
    name: str,
    category: str,
    grade: str,
    battery: int | None,
    price: int,
    stock: int,
    description: str,
    image: str | None,
    seed_dir: Path,
) -> dict[str, Any]:
    """Validate and normalize product fields for create/update."""
    clean_name = (name or "").strip()
    if not clean_name:
        raise DomainValidationError("Product name is required.")

    category_slug = normalize_category(category)
    grade_code = normalize_grade(grade)
    validated_battery = validate_battery_for_category(category_slug, battery)

    if (
        isinstance(price, bool)
        or not isinstance(price, int)
        or not 0 <= price <= MAX_SQLITE_INTEGER
    ):
        raise DomainValidationError(
            f"Price must be a non-negative integer in VND no greater than {MAX_SQLITE_INTEGER}."
        )
    validated_stock = validate_stock_level(stock)

    clean_image: str | None = None
    if image is not None and image.strip():
        candidate = image.strip().lstrip("/")
        if not candidate.startswith("images/") or ".." in candidate or "\\" in candidate:
            raise DomainValidationError("Product photo must be chosen from seed/images/.")
        try:
            image_file = (seed_dir / candidate).resolve()
            images_root = (seed_dir / "images").resolve()
            valid_image = (
                image_file.suffix.lower() in IMAGE_EXTENSIONS
                and images_root in image_file.parents
                and image_file.is_file()
            )
        except (OSError, ValueError):
            valid_image = False
        if not valid_image:
            raise DomainValidationError(
                "Selected product photo must be an existing image in seed/images/."
            )
        clean_image = candidate

    return {
        "name": clean_name,
        "category": category_slug,
        "grade": grade_code,
        "battery": validated_battery,
        "price": price,
        "stock": validated_stock,
        "description": (description or "").strip(),
        "image": clean_image,
    }


def validate_stock_and_prepare_lines(
    requested_lines: list[dict[str, Any]],
    products_by_id: dict[str, dict[str, Any]],
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """Validate requested quantities against stock and prepare order lines + updated stocks."""
    if not requested_lines:
        raise DomainValidationError("Cart is empty.")

    aggregated_quantities: dict[str, int] = {}
    ordered_ids: list[str] = []
    for raw_line in requested_lines:
        product_id = (raw_line.get("product_id") or "").strip()
        quantity = raw_line.get("quantity")
        if not product_id:
            raise DomainValidationError("Product ID is required for every order line.")
        if isinstance(quantity, bool) or not isinstance(quantity, int) or quantity < 1:
            raise DomainValidationError("Quantity must be at least 1.")
        if product_id not in products_by_id:
            raise DomainValidationError(f"Product '{product_id}' was not found.")
        if product_id not in aggregated_quantities:
            ordered_ids.append(product_id)
            aggregated_quantities[product_id] = 0
        aggregated_quantities[product_id] += quantity

    prepared_lines: list[dict[str, Any]] = []
    new_stocks: dict[str, int] = {}

    for product_id in ordered_ids:
        product = products_by_id[product_id]
        qty = aggregated_quantities[product_id]
        available = int(product["stock"])
        if available <= 0:
            raise StockError(f"{product['name']} is sold out.")
        if qty > available:
            raise StockError(
                f"Cannot buy {qty} unit(s) of {product['name']}; only {available} in stock."
            )
        unit_price = int(product["price"])
        prepared_lines.append(
            {
                "product_id": product_id,
                "product_name": product["name"],
                "quantity": qty,
                "unit_price": unit_price,
                "line_total": unit_price * qty,
            }
        )
        new_stocks[product_id] = available - qty

    return prepared_lines, new_stocks


def validate_customer_details(
    *,
    name: str,
    phone: str,
    email: str,
    address: str,
) -> dict[str, str]:
    """Validate checkout customer fields (required + phone/email format)."""
    clean_name = (name or "").strip()
    clean_phone = (phone or "").strip()
    clean_email = (email or "").strip()
    clean_address = (address or "").strip()

    if not clean_name:
        raise DomainValidationError("Customer name is required.")
    if not clean_phone:
        raise DomainValidationError("Phone number is required.")
    if not clean_email:
        raise DomainValidationError("Email address is required.")
    if not clean_address:
        raise DomainValidationError("Delivery address is required.")

    if not PHONE_PATTERN.fullmatch(clean_phone):
        raise DomainValidationError(
            "Phone number must be 10 digits starting with 0 (for example 0901234567)."
        )
    if not EMAIL_PATTERN.fullmatch(clean_email):
        raise DomainValidationError(
            "Email address is invalid (expected format like name@domain.com)."
        )

    return {
        "customer_name": clean_name,
        "customer_phone": clean_phone,
        "customer_email": clean_email,
        "customer_address": clean_address,
    }


def validate_status_transition(current_status: str, new_status: str) -> tuple[str, bool]:
    """Validate order status update and return (normalized_status, should_restore_stock)."""
    cleaned = (new_status or "").strip()
    matched = next((s for s in ORDER_STATUSES if s.casefold() == cleaned.casefold()), None)
    if matched is None:
        raise DomainValidationError(f"Invalid order status: {new_status}")

    if current_status == "Cancelled" and matched != "Cancelled":
        raise DomainValidationError("Cancelled orders cannot be moved back to an active status.")

    should_restore = current_status != "Cancelled" and matched == "Cancelled"
    return matched, should_restore
