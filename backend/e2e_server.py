"""Dedicated test backend server for Playwright E2E tests using an isolated SQLite database."""

from __future__ import annotations

import os
import uvicorn

from backend.app.db import REPO_ROOT, make_engine, reset_and_seed


def main() -> None:
    e2e_db = REPO_ROOT / "backend" / "test_e2e.db"
    if e2e_db.exists():
        e2e_db.unlink()
    os.environ["TAKE_OWNERSHIP_DB"] = str(e2e_db)

    engine = make_engine(e2e_db)
    reset_and_seed(engine)
    engine.dispose()

    from backend.app.main import create_app

    app = create_app(e2e_db)
    port = int(os.environ.get("E2E_BACKEND_PORT", "8001"))
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")


if __name__ == "__main__":
    main()
