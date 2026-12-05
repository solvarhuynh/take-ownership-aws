# Requirements: Take Ownership Web Shop

## Intent Check
- **User Request**: Build the Take Ownership refurbished electronics web shop described in `docs/requirements.md`, using the fixed stack in `docs/TECH_STACK.md`, brand rules in `docs/BRAND.md`, and sample catalog in `seed/seed-products.json`.
- **Request Clarity**: Clear (complete specification, fixed tech stack, and sample data provided in `docs/` and `seed/`).
- **Request Type**: New Project (Greenfield).
- **Scope Estimate**: System-wide (Frontend SPA, Backend FastAPI + SQLite, Unit/Integration/E2E test suites).
- **Complexity Estimate**: Moderate (90-minute timebox; Lean detail level selected; all addons disabled).

## Functional Requirements

### 1. Storefront (Customer)
- **FR-1 Home Page (`/`)**: Display a grid of refurbished devices showing photo, name, formatted VND price, condition grade badge, and numeric battery percentage (`0–100%`, or accessory indicator when `battery` is `null`). Sold-out products (`stock == 0`) show `"Sold out"`.
- **FR-2 Search, Filter, and Sort**: Case-insensitive search by product name; filter by category (`laptop`, `dien-thoai`, `may-tinh-bang`, `phu-kien`) and by condition grade (`A`, `B`, `C`, `Parts`); sort by price or battery percentage.
- **FR-3 Product Detail Page (`/products/:id`)**: Show photo, description, price, condition grade with its meaning (`Like new`, `Light wear`, `Visible wear`, `For parts`), visual battery health bar + numeric percentage, stock count, quantity picker bounded by available stock, and Add to Cart action.
- **FR-4 Persistent Cart (`/cart` + Header)**: Always display total unit count across all cart lines in the header; persist cart across browser refreshes; allow changing line quantities (up to stock), removing lines, and viewing subtotal, shipping fee, and total.
- **FR-5 Checkout & Confirmation (`/checkout`, `/orders/:orderCode`)**: Require customer name, phone number (`10` digits starting with `0`), email (`name@domain.com`), and address with no online payment; block invalid or empty submissions; create order with status `New`, decrement product stock atomically, and display confirmation with order code and total.
- **FR-6 Order Lookup (`/orders/lookup`)**: Allow customers to look up their orders and current status by phone number.

### 2. Admin Area (Shop Owner)
- **FR-7 Admin Overview**: Show non-cancelled revenue (including shipping), total order count, and low-stock devices (`stock <= 3`, including sold-out items).
- **FR-8 Admin Products (`/admin/products`)**: List products with grade and battery; add and edit products (photo optional or selected from `seed/images/`); delete products after explicit confirmation.
- **FR-9 Admin Orders (`/admin/orders`)**: List orders newest first with order code, customer details, total, and status (`New`, `Shipping`, `Completed`, `Cancelled`); allow updating order status and automatically restore product stock when moved to `Cancelled`.

## Business Rules
- **Condition Grades**: `A` (Like new), `B` (Light wear), `C` (Visible wear), `Parts` (For parts), each rendered with its own distinct brand badge color.
- **Battery Health**: Integer `0..100` required for laptops, phones, and tablets; `null` for accessories (`phu-kien`).
- **Currency & Shipping**: Integer VND formatted on the frontend as `190.000 ₫`. Shipping is `0 ₫` when `subtotal >= 500.000 ₫`, otherwise `30.000 ₫`. `total = subtotal + shipping`.
- **Stock Integrity**: Sold-out items and quantities above available stock cannot be purchased; backend is the single source of truth for prices, stock, and totals.

## Non-Functional & Technical Constraints
- **Fixed Stack**: React + TypeScript + Vite in `frontend/`, Python 3.12 (`uv`) + FastAPI + SQLAlchemy Core (no raw SQL) + single SQLite file in `backend/`, Playwright (`channel: 'chrome'`) in `e2e/`.
- **Commands**: `npm install` (with `postinstall: uv sync`), `npm run dev`, `npm run seed`, and `npm test` (isolated test database).
- **Read-Only Directories**: `docs/` and `seed/` must remain unmodified.
- **Brand Compliance**: Google Fonts (`Instrument Sans`, `Instrument Serif`, `JetBrains Mono`), `#F0F4F5` light page surface, rounded white panels without outlines or single-edge borders, no gradients, plain business language without exclamation marks.

## Summary
Lean requirements baseline covering all mandatory store, cart, checkout, admin, persistence, testing, and brand rules plus key bonus extras, structured as a single unit of work (`take-ownership-shop`).
