"""Shared API fixture backed by an isolated SQLite database for every test."""

from pathlib import Path

from fastapi.testclient import TestClient
import pytest

from backend.app.main import create_app


@pytest.fixture()
def client(tmp_path: Path):
    with TestClient(create_app(tmp_path / "pytest_shop.db")) as test_client:
        yield test_client
