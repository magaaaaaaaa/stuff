import json

import httpx
import pytest
import respx

import draft
from draft_schema import validate

URL = "https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent"

GOOD = {
    "version": 1,
    "questions": [
        {
            "text": "Назовите штат США",
            "type": "filter",
            "answers": [
                {"text": "Калифорния", "level": "obvious"},
                {"text": "Делавэр", "level": "rare"},
                {"text": "Вайоминг", "level": "gem", "note": "Заметка"},
            ],
        }
    ],
}
BAD = json.loads(json.dumps(GOOD))
BAD["questions"][0]["answers"][0].update(level="gem", note="x")  # two gems


def reply(doc):
    return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(doc, ensure_ascii=False)}]}}]})


@pytest.fixture(autouse=True)
def env(monkeypatch):
    monkeypatch.setenv("GEMINI_MODEL", "test-model")
    monkeypatch.setenv("GEMINI_API_KEY", "dummy")


@respx.mock
def test_writes_valid_file(tmp_path):
    route = respx.post(URL).mock(return_value=reply(GOOD))
    out = tmp_path / "sub" / "states.json"
    code = draft.main(["--idea", "Назовите штат США", "--type", "filter", "--out", str(out)])
    assert code == 0
    doc = json.loads(out.read_text(encoding="utf-8"))
    assert validate(doc) == []
    req = route.calls[0].request
    assert req.headers["x-goog-api-key"] == "dummy"
    body = json.loads(req.content)
    cfg = body["generationConfig"]
    assert cfg["responseMimeType"] == "application/json"
    assert cfg["responseSchema"]["type"] == "OBJECT"
    assert "Назовите штат США" in body["contents"][0]["parts"][0]["text"]


@respx.mock
def test_retries_once_on_invalid_output(tmp_path):
    route = respx.post(URL).mock(side_effect=[reply(BAD), reply(GOOD)])
    out = tmp_path / "o.json"
    assert draft.main(["--idea", "x", "--type", "filter", "--expand", "0", "--out", str(out)]) == 0
    assert route.call_count == 2
    assert "gem" in json.loads(route.calls[1].request.content)["contents"][-1]["parts"][0]["text"]


@respx.mock
def test_fails_after_second_invalid_output(tmp_path, capsys):
    route = respx.post(URL).mock(return_value=reply(BAD))
    out = tmp_path / "o.json"
    assert draft.main(["--idea", "x", "--type", "filter", "--out", str(out)]) == 1
    assert route.call_count == 2
    assert not out.exists()


@respx.mock
def test_non_2xx_is_a_clear_error_without_key(tmp_path, capsys):
    respx.post(URL).mock(return_value=httpx.Response(429, json={"error": {"message": "quota"}}))
    assert draft.main(["--idea", "x", "--type", "filter", "--out", str(tmp_path / "o.json")]) == 1
    err = capsys.readouterr().err
    assert "429" in err and "quota" in err and "dummy" not in err


@respx.mock
def test_ideas_mode_asks_for_n_questions(tmp_path):
    route = respx.post(URL).mock(return_value=reply(GOOD))
    assert draft.main(["--ideas", "10", "--type", "property", "--out", str(tmp_path / "o.json")]) == 0
    assert "10" in json.loads(route.calls[0].request.content)["contents"][0]["parts"][0]["text"]


def test_requires_model_env(monkeypatch, tmp_path, capsys):
    monkeypatch.delenv("GEMINI_MODEL")
    assert draft.main(["--idea", "x", "--type", "filter", "--out", str(tmp_path / "o.json")]) == 2
    assert "GEMINI_MODEL" in capsys.readouterr().err


def test_idea_and_ideas_are_exclusive(tmp_path):
    with pytest.raises(SystemExit):
        draft.main(["--idea", "x", "--ideas", "3", "--type", "filter", "--out", str(tmp_path / "o.json")])


@respx.mock
def test_quality_warnings_printed_exit_zero(tmp_path, capsys):
    weak = {"version": 1, "questions": [{"text": "T", "type": "filter", "answers": [{"text": "А", "level": "obvious"}, {"text": "Б"}]}]}
    respx.post(URL).mock(return_value=reply(weak))
    assert draft.main(["--idea", "x", "--type", "filter", "--out", str(tmp_path / "o.json")]) == 0
    err = capsys.readouterr().err
    assert "one gem" in err and "obvious" in err and "no level" in err
