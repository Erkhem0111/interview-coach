import pytest

from app.services import llm_service


class FakeAPIError(Exception):
    def __init__(self, code):
        super().__init__(f"error {code}")
        self.code = code


def test_retries_transient_error_then_succeeds():
    calls = []

    def call():
        calls.append(1)
        if len(calls) < 3:
            raise FakeAPIError(503)
        return "ok"

    assert llm_service._with_retry(call, delays=(0, 0)) == "ok"
    assert len(calls) == 3


def test_gives_up_with_mongolian_message():
    def call():
        raise FakeAPIError(503)

    with pytest.raises(RuntimeError, match="Gemini түр ачаалалтай"):
        llm_service._with_retry(call, delays=(0, 0))


def test_does_not_retry_other_errors():
    calls = []

    def call():
        calls.append(1)
        raise FakeAPIError(400)

    with pytest.raises(FakeAPIError):
        llm_service._with_retry(call, delays=(0, 0))
    assert len(calls) == 1
