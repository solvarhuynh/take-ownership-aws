"""CLI script for `npm run seed`."""

from __future__ import annotations

from backend.app.db import make_engine, reset_and_seed, resolve_db_path


def main() -> None:
    db_path = resolve_db_path()
    engine = make_engine(db_path)
    try:
        reset_and_seed(engine)
        print(f"Database reset to sample data at {db_path}")
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
