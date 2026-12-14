"""Vercel entrypoint for the portfolio demo with instance-local SQLite."""

from pathlib import Path
from tempfile import gettempdir

from backend.app.db import init_db
from backend.app.main import create_app


app = create_app(Path(gettempdir()) / "take_ownership_demo.db")
# Initialize on cold start as well as through FastAPI's lifespan: serverless
# adapters do not all run ASGI lifespan events before dispatching requests.
init_db(app.state.engine)
