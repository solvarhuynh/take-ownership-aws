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

### 2. Reset and Seed Database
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
