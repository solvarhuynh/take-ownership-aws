# Build Instructions

## Prerequisites
- **Node.js**: v22.12 or later (with npm)
- **uv**: Python package/runtime manager (manages Python 3.12+ and `.venv`)
- **Google Chrome**: Installed for Playwright end-to-end verification

## Build Steps

### 1. Install Dependencies
```bash
npm install
```
(`postinstall` runs `uv sync` to install backend dependencies.)

### 2. Database Initialization

The backend creates missing tables and seeds a fresh database when it starts. Existing databases automatically gain the product-details table and missing matching sample details; product edits, stock, orders, and saved details are preserved. No reset command is needed to use this feature.

To deliberately restore the original sample catalog and curated details, removing existing orders and custom products:
```bash
npm run seed
```

### 3. Run Development Servers
```bash
npm run dev
```
- Frontend: `http://127.0.0.1:5173`
- Backend API: `http://127.0.0.1:8000`

### 4. Production Frontend Build
```bash
npm --workspace frontend run build
```

## Managing Product Information

Open **Admin → Products → Edit → Product details** (Vietnamese: **Quản trị → Sản phẩm → Sửa → Thông tin chi tiết**). Enter the overview and purchase note in Vietnamese, with optional English translations; add specification label/value pairs and verified reference links. English display falls back to supplied Vietnamese content when a translation is missing.

Each overview/note allows 2,000 characters per language; up to 40 unique specification rows allow 200 characters per field, and up to 5 named HTTP(S) source links allow 2,048 characters per URL. Delete unused rows instead of saving incomplete pairs. Clearing all fields and removing every row saves `details: null`.

The initial ten supplements are maintained in `backend/data/product-details.json`. They use the existing seed identity without changing `seed/`. Once a product has saved details (including an intentional clear), edit it through Admin; changing the JSON file does not overwrite existing database content. Product information is served from SQLite without runtime scraping or AI calls.
