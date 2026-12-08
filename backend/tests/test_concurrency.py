"""Нэг загварыг хэд хэдэн thread нэгэн зэрэг ашиглахгүй байх."""

import threading
import time

from app.config import settings
from app.services import stt_service


def test_transcribe_never_runs_concurrently(monkeypatch):
    state = {"now": 0, "max": 0}
    guard = threading.Lock()

    def fake_pipe(path, **kwargs):
        with guard:
            state["now"] += 1
            state["max"] = max(state["max"], state["now"])
        time.sleep(0.05)
        with guard:
            state["now"] -= 1
        return {"text": "сайн байна уу", "chunks": []}

    monkeypatch.setattr(settings, "use_mocks", False)
    monkeypatch.setattr(stt_service, "_pipeline", lambda: fake_pipe)
    threads = [threading.Thread(target=stt_service.transcribe, args=("x.wav",)) for _ in range(6)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert state["max"] == 1
