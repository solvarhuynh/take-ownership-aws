"""Pydantic request and response schemas for the JSON API."""

from __future__ import annotations

from typing import Annotated

from pydantic import BaseModel, Field, HttpUrl, StrictInt, StringConstraints, field_validator


ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
DetailText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]


class LocalizedText(BaseModel):
    vi: DetailText = ""
    en: DetailText = ""


class ProductSpecification(BaseModel):
    label: ShortText
    value: ShortText
    label_en: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] = ""
    value_en: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] = ""


class ProductSource(BaseModel):
    label: ShortText
    url: HttpUrl = Field(max_length=2048)


class ProductDetails(BaseModel):
    overview: LocalizedText = Field(default_factory=LocalizedText)
    note: LocalizedText = Field(default_factory=LocalizedText)
    specifications: list[ProductSpecification] = Field(default_factory=list, max_length=40)
    sources: list[ProductSource] = Field(default_factory=list, max_length=5)

    @field_validator("specifications")
    @classmethod
    def unique_labels(cls, specifications: list[ProductSpecification]) -> list[ProductSpecification]:
        labels = [spec.label.casefold() for spec in specifications]
        if len(labels) != len(set(labels)):
            raise ValueError("Specification labels must be unique.")
        return specifications


class ProductCreateRequest(BaseModel):
    name: str
    category: str
    grade: str
    battery: StrictInt | None = None
    price: StrictInt
    stock: StrictInt
    description: str = ""
    image: str | None = None
    details: ProductDetails | None = None


class ProductUpdateRequest(BaseModel):
    name: str
    category: str
    grade: str
    battery: StrictInt | None = None
    price: StrictInt
    stock: StrictInt
    description: str = ""
    image: str | None = None
    details: ProductDetails | None = None


class ProductResponse(BaseModel):
    id: str
    name: str
    category: str
    grade: str
    battery: int | None
    price: int
    stock: int
    image: str | None
    description: str
    details: ProductDetails | None = None


class OrderLineRequest(BaseModel):
    product_id: str
    quantity: StrictInt


class OrderCreateRequest(BaseModel):
    customer_name: str = ""
    customer_phone: str = ""
    customer_email: str = ""
    customer_address: str = ""
    lines: list[OrderLineRequest] = Field(default_factory=list)


class OrderLineResponse(BaseModel):
    product_id: str
    product_name: str
    quantity: int
    unit_price: int
    line_total: int


class PublicOrderResponse(BaseModel):
    id: int
    order_code: str
    subtotal: int
    shipping_fee: int
    total: int
    status: str
    created_at: str
    lines: list[OrderLineResponse]


class OrderResponse(PublicOrderResponse):
    customer_name: str
    customer_phone: str
    customer_email: str
    customer_address: str


class OrderStatusUpdateRequest(BaseModel):
    status: str


class AdminOverviewResponse(BaseModel):
    revenue: int
    order_count: int
    low_stock_products: list[ProductResponse]


class ChatTurnRequest(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str
    history: list[ChatTurnRequest] = Field(default_factory=list)
    lang: str = "vi"


class ChatResponse(BaseModel):
    reply: str
    mode: str
    suggested_products: list[ProductResponse] = Field(default_factory=list)
