"""FastAPI JSON API routes for store and admin."""

from __future__ import annotations

from datetime import datetime, timezone
import secrets
from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request, status
from sqlalchemy import Engine, delete, func, insert, select, update

from backend.app.chat import generate_shop_reply
from backend.app.db import SEED_DIR, write_transaction
from backend.app.models import order_lines_table, orders_table, product_details_table, products_table
from backend.app.rules import (
    CATEGORY_INFO,
    DomainValidationError,
    FREE_SHIPPING_THRESHOLD,
    GRADE_INFO,
    IMAGE_EXTENSIONS,
    ORDER_STATUSES,
    STANDARD_SHIPPING_FEE,
    StockError,
    calculate_order_totals,
    normalize_category,
    normalize_grade,
    validate_customer_details,
    validate_product_payload,
    validate_status_transition,
    validate_stock_and_prepare_lines,
    validate_stock_level,
)
from backend.app.schemas import (
    AdminOverviewResponse,
    ChatRequest,
    ChatResponse,
    OrderCreateRequest,
    OrderResponse,
    OrderStatusUpdateRequest,
    ProductCreateRequest,
    ProductResponse,
    ProductUpdateRequest,
    PublicOrderResponse,
)

router = APIRouter(prefix="/api")


def _get_engine(request: Request) -> Engine:
    return request.app.state.engine


def _row_to_product(row: Any) -> dict[str, Any]:
    mapping = row._mapping
    return {
        "id": mapping["id"],
        "name": mapping["name"],
        "category": mapping["category"],
        "grade": mapping["grade"],
        "battery": mapping["battery"],
        "price": mapping["price"],
        "stock": mapping["stock"],
        "image": mapping["image"],
        "description": mapping["description"],
        "details": mapping.get("details"),
    }


def _products_with_details():
    return select(products_table, product_details_table.c.content.label("details")).select_from(
        products_table.outerjoin(product_details_table, products_table.c.id == product_details_table.c.product_id)
    )


def _save_product_details(conn, product_id: str, details) -> None:
    content = details.model_dump(mode="json") if details is not None else None
    existing = conn.execute(
        select(product_details_table.c.product_id).where(product_details_table.c.product_id == product_id)
    ).first()
    if existing is None:
        conn.execute(insert(product_details_table).values(product_id=product_id, content=content))
    else:
        conn.execute(
            update(product_details_table)
            .where(product_details_table.c.product_id == product_id)
            .values(content=content)
        )


def _next_product_id(existing_ids: list[str]) -> str:
    max_num = 0
    for pid in existing_ids:
        if pid.startswith("d") and pid[1:].isdigit():
            max_num = max(max_num, int(pid[1:]))
    next_num = max_num + 1
    candidate = f"d{next_num:02d}"
    existing_set = set(existing_ids)
    while candidate in existing_set:
        next_num += 1
        candidate = f"d{next_num:02d}"
    return candidate


def _generate_order_code(existing_codes: set[str]) -> str:
    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    for _ in range(20):
        suffix = secrets.token_hex(4).upper()
        code = f"TO-{date_part}-{suffix}"
        if code not in existing_codes:
            return code
    return f"TO-{date_part}-{secrets.token_hex(6).upper()}"


def _list_available_images() -> list[str]:
    images_dir = SEED_DIR / "images"
    if not images_dir.is_dir():
        return []
    result: list[str] = []
    for path in sorted(images_dir.iterdir()):
        if path.is_file() and path.suffix.lower() in IMAGE_EXTENSIONS:
            result.append(f"images/{path.name}")
    return result


def _hydrate_orders(conn, order_rows: list[Any]) -> list[dict[str, Any]]:
    if not order_rows:
        return []
    order_ids = [row._mapping["id"] for row in order_rows]
    line_rows = conn.execute(
        select(order_lines_table)
        .where(order_lines_table.c.order_id.in_(order_ids))
        .order_by(order_lines_table.c.id.asc())
    ).fetchall()

    lines_by_order: dict[int, list[dict[str, Any]]] = {oid: [] for oid in order_ids}
    for lrow in line_rows:
        lm = lrow._mapping
        lines_by_order[lm["order_id"]].append(
            {
                "product_id": lm["product_id"],
                "product_name": lm["product_name"],
                "quantity": lm["quantity"],
                "unit_price": lm["unit_price"],
                "line_total": lm["line_total"],
            }
        )

    orders: list[dict[str, Any]] = []
    for orow in order_rows:
        om = orow._mapping
        orders.append(
            {
                "id": om["id"],
                "order_code": om["order_code"],
                "customer_name": om["customer_name"],
                "customer_phone": om["customer_phone"],
                "customer_email": om["customer_email"],
                "customer_address": om["customer_address"],
                "subtotal": om["subtotal"],
                "shipping_fee": om["shipping_fee"],
                "total": om["total"],
                "status": om["status"],
                "created_at": om["created_at"],
                "lines": lines_by_order.get(om["id"], []),
            }
        )
    return orders


@router.get("/meta")
def get_meta() -> dict[str, Any]:
    """Return reference metadata for categories, grades, statuses, shipping, and seed images."""
    return {
        "categories": CATEGORY_INFO,
        "grades": GRADE_INFO,
        "statuses": list(ORDER_STATUSES),
        "images": _list_available_images(),
        "shipping": {
            "free_threshold": FREE_SHIPPING_THRESHOLD,
            "standard_fee": STANDARD_SHIPPING_FEE,
        },
    }


@router.get("/products", response_model=list[ProductResponse])
def list_products(
    request: Request,
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    grade: str | None = Query(default=None),
    sort: str | None = Query(default=None),
    in_stock: bool = Query(default=False),
    min_battery: int | None = Query(default=None, ge=0, le=100),
) -> list[dict[str, Any]]:
    """List products with optional case-insensitive search, category/grade/stock/battery filters, and sorting."""
    stmt = _products_with_details().order_by(products_table.c.id.asc())

    if category and category.strip():
        try:
            cat_slug = normalize_category(category)
        except DomainValidationError:
            return []
        stmt = stmt.where(products_table.c.category == cat_slug)

    if grade and grade.strip():
        try:
            grade_code = normalize_grade(grade)
        except DomainValidationError:
            return []
        stmt = stmt.where(products_table.c.grade == grade_code)

    if in_stock:
        stmt = stmt.where(products_table.c.stock > 0)

    if min_battery is not None:
        stmt = stmt.where(
            products_table.c.battery.is_not(None),
            products_table.c.battery >= min_battery,
        )

    engine = _get_engine(request)
    with engine.connect() as conn:
        rows = conn.execute(stmt).fetchall()

    items = [_row_to_product(row) for row in rows]

    if search and search.strip():
        needle = search.strip().casefold()
        items = [item for item in items if needle in item["name"].casefold()]

    if sort == "price_asc":
        items.sort(key=lambda p: (p["price"], p["id"]))
    elif sort == "price_desc":
        items.sort(key=lambda p: (-p["price"], p["id"]))
    elif sort == "battery_desc":
        items.sort(
            key=lambda p: (
                1 if p["battery"] is None else 0,
                -(p["battery"] or 0),
                p["id"],
            )
        )
    elif sort == "battery_asc":
        items.sort(
            key=lambda p: (
                1 if p["battery"] is None else 0,
                p["battery"] if p["battery"] is not None else 999,
                p["id"],
            )
        )

    return items


@router.get("/products/{product_id}", response_model=ProductResponse)
def get_product(product_id: str, request: Request) -> dict[str, Any]:
    """Fetch a single product by ID."""
    engine = _get_engine(request)
    with engine.connect() as conn:
        row = conn.execute(
            _products_with_details().where(products_table.c.id == product_id)
        ).first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    return _row_to_product(row)


@router.post("/products", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductCreateRequest, request: Request) -> dict[str, Any]:
    """Create a new product in admin."""
    try:
        validated = validate_product_payload(
            name=payload.name,
            category=payload.category,
            grade=payload.grade,
            battery=payload.battery,
            price=payload.price,
            stock=payload.stock,
            description=payload.description,
            image=payload.image,
            seed_dir=SEED_DIR,
        )
    except DomainValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    engine = _get_engine(request)
    with write_transaction(engine) as conn:
        active_ids = [
            row._mapping["id"]
            for row in conn.execute(select(products_table.c.id)).fetchall()
        ]
        historical_ids = [
            row._mapping["product_id"]
            for row in conn.execute(select(order_lines_table.c.product_id).distinct()).fetchall()
        ]
        new_id = _next_product_id(active_ids + historical_ids)
        record = {"id": new_id, **validated}
        conn.execute(insert(products_table).values(**record))
        _save_product_details(conn, new_id, payload.details)
    return {**record, "details": payload.details}


@router.put("/products/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: str, payload: ProductUpdateRequest, request: Request
) -> dict[str, Any]:
    """Update an existing product in admin."""
    try:
        validated = validate_product_payload(
            name=payload.name,
            category=payload.category,
            grade=payload.grade,
            battery=payload.battery,
            price=payload.price,
            stock=payload.stock,
            description=payload.description,
            image=payload.image,
            seed_dir=SEED_DIR,
        )
    except DomainValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    engine = _get_engine(request)
    with write_transaction(engine) as conn:
        existing = conn.execute(
            select(products_table.c.id).where(products_table.c.id == product_id)
        ).first()
        if existing is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
        conn.execute(
            update(products_table)
            .where(products_table.c.id == product_id)
            .values(**validated)
        )
        if "details" in payload.model_fields_set:
            _save_product_details(conn, product_id, payload.details)
        row = conn.execute(_products_with_details().where(products_table.c.id == product_id)).one()
        return _row_to_product(row)


@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: str, request: Request) -> None:
    """Delete a product in admin."""
    engine = _get_engine(request)
    with write_transaction(engine) as conn:
        existing = conn.execute(
            select(products_table.c.id).where(products_table.c.id == product_id)
        ).first()
        if existing is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
        conn.execute(delete(product_details_table).where(product_details_table.c.product_id == product_id))
        conn.execute(delete(products_table).where(products_table.c.id == product_id))


@router.post("/orders", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def create_order(payload: OrderCreateRequest, request: Request) -> dict[str, Any]:
    """Validate customer details and stock, create order, and decrement product stock."""
    try:
        customer = validate_customer_details(
            name=payload.customer_name,
            phone=payload.customer_phone,
            email=payload.customer_email,
            address=payload.customer_address,
        )
    except DomainValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    requested_lines = [
        {"product_id": line.product_id, "quantity": line.quantity}
        for line in payload.lines
    ]
    if not requested_lines:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Cart is empty."
        )

    engine = _get_engine(request)
    with write_transaction(engine) as conn:
        product_rows = conn.execute(select(products_table)).fetchall()
        products_by_id = {row._mapping["id"]: _row_to_product(row) for row in product_rows}

        try:
            prepared_lines, new_stocks = validate_stock_and_prepare_lines(
                requested_lines, products_by_id
            )
            subtotal, shipping_fee, total = calculate_order_totals(prepared_lines)
        except (DomainValidationError, StockError) as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
            ) from exc

        existing_codes = {
            row._mapping["order_code"]
            for row in conn.execute(select(orders_table.c.order_code)).fetchall()
        }
        order_code = _generate_order_code(existing_codes)
        created_at = datetime.now(timezone.utc).replace(microsecond=0).isoformat()

        for pid, updated_stock in new_stocks.items():
            conn.execute(
                update(products_table)
                .where(products_table.c.id == pid)
                .values(stock=updated_stock)
            )

        insert_result = conn.execute(
            insert(orders_table).values(
                order_code=order_code,
                customer_name=customer["customer_name"],
                customer_phone=customer["customer_phone"],
                customer_email=customer["customer_email"],
                customer_address=customer["customer_address"],
                subtotal=subtotal,
                shipping_fee=shipping_fee,
                total=total,
                status="New",
                created_at=created_at,
            )
        )
        order_id = int(insert_result.inserted_primary_key[0])

        conn.execute(
            insert(order_lines_table),
            [{"order_id": order_id, **line} for line in prepared_lines],
        )

        created_row = conn.execute(
            select(orders_table).where(orders_table.c.id == order_id)
        ).first()
        return _hydrate_orders(conn, [created_row])[0]


@router.get("/orders", response_model=list[OrderResponse])
def list_orders(request: Request) -> list[dict[str, Any]]:
    """List all orders newest first for admin."""
    engine = _get_engine(request)
    with engine.connect() as conn:
        order_rows = conn.execute(
            select(orders_table).order_by(orders_table.c.id.desc())
        ).fetchall()
        return _hydrate_orders(conn, order_rows)


def _to_public_order(order: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": order["id"],
        "order_code": order["order_code"],
        "subtotal": order["subtotal"],
        "shipping_fee": order["shipping_fee"],
        "total": order["total"],
        "status": order["status"],
        "created_at": order["created_at"],
        "lines": order["lines"],
    }


@router.get("/orders/lookup", response_model=list[PublicOrderResponse])
def lookup_orders(
    request: Request, phone: str = Query(..., min_length=1)
) -> list[dict[str, Any]]:
    """Look up customer orders by phone number, newest first (without exposing PII)."""
    clean_phone = phone.strip()
    engine = _get_engine(request)
    with engine.connect() as conn:
        order_rows = conn.execute(
            select(orders_table)
            .where(orders_table.c.customer_phone == clean_phone)
            .order_by(orders_table.c.id.desc())
        ).fetchall()
        return [_to_public_order(o) for o in _hydrate_orders(conn, order_rows)]


@router.get("/orders/{order_code}", response_model=PublicOrderResponse)
def get_order_by_code(order_code: str, request: Request) -> dict[str, Any]:
    """Fetch a single order summary by its order code (without exposing PII)."""
    engine = _get_engine(request)
    with engine.connect() as conn:
        row = conn.execute(
            select(orders_table).where(orders_table.c.order_code == order_code)
        ).first()
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Order not found."
            )
        return _to_public_order(_hydrate_orders(conn, [row])[0])


@router.patch("/orders/{order_code}/status", response_model=OrderResponse)
def update_order_status(
    order_code: str, payload: OrderStatusUpdateRequest, request: Request
) -> dict[str, Any]:
    """Change an order's status in admin. Moving to Cancelled restores item stock."""
    engine = _get_engine(request)
    with write_transaction(engine) as conn:
        order_row = conn.execute(
            select(orders_table).where(orders_table.c.order_code == order_code)
        ).first()
        if order_row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Order not found."
            )

        current_status = order_row._mapping["status"]
        order_id = order_row._mapping["id"]

        try:
            next_status, should_restore = validate_status_transition(
                current_status, payload.status
            )
        except DomainValidationError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
            ) from exc

        if should_restore:
            line_rows = conn.execute(
                select(order_lines_table).where(order_lines_table.c.order_id == order_id)
            ).fetchall()
            for lrow in line_rows:
                pid = lrow._mapping["product_id"]
                qty = int(lrow._mapping["quantity"])
                prod_row = conn.execute(
                    select(products_table.c.stock).where(products_table.c.id == pid)
                ).first()
                if prod_row is not None:
                    try:
                        restored_stock = validate_stock_level(int(prod_row._mapping["stock"]) + qty)
                    except DomainValidationError as exc:
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
                        ) from exc
                    conn.execute(
                        update(products_table)
                        .where(products_table.c.id == pid)
                        .values(stock=restored_stock)
                    )

        conn.execute(
            update(orders_table)
            .where(orders_table.c.id == order_id)
            .values(status=next_status)
        )

        updated_row = conn.execute(
            select(orders_table).where(orders_table.c.id == order_id)
        ).first()
        return _hydrate_orders(conn, [updated_row])[0]


@router.get("/admin/overview", response_model=AdminOverviewResponse)
def get_admin_overview(request: Request) -> dict[str, Any]:
    """Return admin KPIs: non-cancelled revenue (shipping included), order count, and low stock."""
    engine = _get_engine(request)
    with engine.connect() as conn:
        # SQLite SUM can overflow even when every order total fits its integer
        # column. Python integer addition preserves the exact aggregate.
        revenue = sum(
            conn.execute(
                select(orders_table.c.total).where(orders_table.c.status != "Cancelled")
            ).scalars()
        )
        order_count = conn.execute(
            select(func.count()).select_from(orders_table)
        ).scalar_one()
        low_stock_rows = conn.execute(
            select(products_table)
            .where(products_table.c.stock <= 3)
            .order_by(products_table.c.stock.asc(), products_table.c.id.asc())
        ).fetchall()

    return {
        "revenue": int(revenue),
        "order_count": int(order_count),
        "low_stock_products": [_row_to_product(row) for row in low_stock_rows],
    }


@router.post("/chat", response_model=ChatResponse)
def chat_with_assistant(payload: ChatRequest, request: Request) -> dict[str, Any]:
    """Answer customer shopping questions using Gemini API or live SQLite catalog fallback."""
    clean_message = payload.message.strip()
    if not clean_message:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message is required.",
        )
    if len(clean_message) > 1000:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message must be 1000 characters or fewer.",
        )

    engine = _get_engine(request)
    with engine.connect() as conn:
        rows = conn.execute(
            select(products_table).order_by(products_table.c.id.asc())
        ).fetchall()
    products = [_row_to_product(row) for row in rows]
    history = [
        {"role": turn.role, "content": turn.content}
        for turn in payload.history[-8:]
        if turn.role in {"user", "assistant"} and turn.content.strip()
    ]
    return generate_shop_reply(
        message=clean_message,
        history=history,
        products=products,
        lang=payload.lang,
    )
