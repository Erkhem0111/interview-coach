"""Тестийн орчин: хуурамч горим, түр SQLite файл. app-г импортлохын ӨМНӨ тохируулна."""

import os
import tempfile

os.environ["USE_MOCKS"] = "true"
os.environ["REQUIRE_AUTH"] = "false"  # test_auth_guard.py тусдаа асаана
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/test.db"
os.environ["JWT_SECRET"] = "test-secret-not-for-production-0123456789abcdef"

from app.db import init_db  # noqa: E402

init_db()
