"""SQLAlchemy Core table definitions (no raw SQL)."""

from sqlalchemy import JSON, Column, ForeignKey, Integer, MetaData, String, Table

metadata = MetaData()

categories_table = Table(
    "categories",
    metadata,
    Column("slug", String(64), primary_key=True),
    Column("name", String(128), nullable=False),
)

grades_table = Table(
    "grades",
    metadata,
    Column("code", String(16), primary_key=True),
    Column("name", String(128), nullable=False),
)

products_table = Table(
    "products",
    metadata,
    Column("id", String(32), primary_key=True),
    Column("name", String(255), nullable=False),
    Column("category", String(64), ForeignKey("categories.slug"), nullable=False),
    Column("grade", String(16), ForeignKey("grades.code"), nullable=False),
    Column("battery", Integer, nullable=True),
    Column("price", Integer, nullable=False),
    Column("stock", Integer, nullable=False),
    Column("image", String(255), nullable=True),
    Column("description", String(2000), nullable=False, default=""),
)

product_details_table = Table(
    "product_details",
    metadata,
    Column("product_id", String(32), ForeignKey("products.id"), primary_key=True),
    Column("content", JSON, nullable=True),
)

orders_table = Table(
    "orders",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("order_code", String(32), unique=True, nullable=False),
    Column("customer_name", String(255), nullable=False),
    Column("customer_phone", String(32), nullable=False),
    Column("customer_email", String(255), nullable=False),
    Column("customer_address", String(1000), nullable=False),
    Column("subtotal", Integer, nullable=False),
    Column("shipping_fee", Integer, nullable=False),
    Column("total", Integer, nullable=False),
    Column("status", String(32), nullable=False),
    Column("created_at", String(64), nullable=False),
)

order_lines_table = Table(
    "order_lines",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("order_id", Integer, ForeignKey("orders.id"), nullable=False),
    Column("product_id", String(32), nullable=False),
    Column("product_name", String(255), nullable=False),
    Column("quantity", Integer, nullable=False),
    Column("unit_price", Integer, nullable=False),
    Column("line_total", Integer, nullable=False),
)
