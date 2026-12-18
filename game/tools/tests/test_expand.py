import copy
import json

import httpx
import pytest
import respx

import draft
from draft_schema import validate

URL = "https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent"
IDEA = "Назовите что-то полосатое"


def ans(text, level="deep", **kw):
    return {"text": text, "level": level, **kw}


def doc_of(answers, text=IDEA):
    return {"version": 1, "questions": [{"text": text, "type": "property", "answers": answers}]}


BASE = doc_of([
    ans("Зебра", "obvious"), ans("Тигр", "obvious"), ans("Арбуз", "obvious"),
    ans("Шмель", "rare", aliases=["Шмель обыкновенный"]),
    ans("Ёж", "solid"),
    ans("Окапи", "gem", note="Заметка"),
])


def reply(doc):
    return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(doc, ensure_ascii=False)}]}}]})


def more(n, prefix="Новый", **first):
    items = [ans(f"{prefix} {i}") for i in range(n)]
    if first:
        items[0].update(first)
    return doc_of(items)


@pytest.fixture(autouse=True)
def env(monkeypatch):
    monkeypatch.setenv("GEMINI_MODEL", "test-model")
    monkeypatch.setenv("GEMINI_API_KEY", "dummy")


def run(tmp_path, *extra):
    out = tmp_path / "o.json"
    code = draft.main(["--idea", IDEA, "--type", "property", "--out", str(out), *extra])
    return code, (json.loads(out.read_text(encoding="utf-8")) if out.exists() else None)


@respx.mock
def test_expansion_merges_dedupes_and_demotes(tmp_path):
    extra = doc_of([
        ans("зебра", "rare"),                                # canonical collision
        ans("Еж", "rare"),                                   # ё/е collision
        ans("Шмель-обыкновенный", "rare"),                   # collides with an existing alias (punctuation)
        ans("Новый А", "gem", note="x"),                     # gem -> rare
        {"text": "Новый Б"},                                 # no level -> deep
        ans("Новый В", "solid", aliases=["Зебра"]),          # alias collides with existing canonical -> dropped
        ans("Новый Г", "obvious"),
        ans("новый г", "deep"),                              # duplicate within the batch
        ans("Новый Д"), ans("Новый Е"), ans("Новый Ж"),
    ])
    route = respx.post(URL).mock(side_effect=[reply(BASE), reply(extra), reply(more(0))])
    code, doc = run(tmp_path, "--expand", "2")
    assert code == 0
    answers = doc["questions"][0]["answers"]
    texts = [a["text"] for a in answers]
    assert texts[:6] == [a["text"] for a in BASE["questions"][0]["answers"]]
    assert texts[6:] == ["Новый А", "Новый Б", "Новый Г", "Новый Д", "Новый Е", "Новый Ж"]
    by = {a["text"]: a for a in answers}
    assert by["Новый А"]["level"] == "rare" and by["Новый Б"]["level"] == "deep" and by["Новый Г"]["level"] == "obvious"
    assert [a["level"] for a in answers].count("gem") == 1 and by["Окапи"]["level"] == "gem"
    assert validate(doc) == []
    # the follow-up continues the conversation and sends the current canonical texts
    body = json.loads(route.calls[1].request.content)
    assert [c["role"] for c in body["contents"]] == ["user", "model", "user"]
    last = body["contents"][-1]["parts"][0]["text"]
    assert "60" in last and "Зебра" in last and "Окапи" in last
    assert route.call_count == 3  # 6 new (>= 5) continues; the second turn adds 0 and stops


@respx.mock
def test_runs_requested_rounds_and_stops_early(tmp_path):
    route = respx.post(URL).mock(side_effect=[reply(BASE), reply(more(10, "А")), reply(more(3, "Б")), reply(more(10, "В"))])
    code, doc = run(tmp_path, "--expand", "3")
    assert code == 0
    assert route.call_count == 3  # third call added only 3 (< 5): stop, fourth never made
    assert len(doc["questions"][0]["answers"]) == 6 + 10 + 3


@respx.mock
def test_expand_zero_makes_one_call(tmp_path):
    route = respx.post(URL).mock(return_value=reply(BASE))
    code, doc = run(tmp_path, "--expand", "0")
    assert code == 0 and route.call_count == 1
    assert len(doc["questions"][0]["answers"]) == 6


@respx.mock
def test_default_expand_is_two(tmp_path):
    route = respx.post(URL).mock(side_effect=[reply(BASE), reply(more(10, "А")), reply(more(10, "Б")), reply(more(10, "В"))])
    run(tmp_path)
    assert route.call_count == 3


def test_expand_range_checked(tmp_path, capsys):
    assert draft.main(["--idea", IDEA, "--type", "property", "--out", str(tmp_path / "o.json"), "--expand", "6"]) == 2
    assert "--expand" in capsys.readouterr().err


@pytest.mark.parametrize("bad", [
    httpx.Response(500, json={"error": {"message": "boom"}}),
    httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "not json"}]}}]}),
    reply({"version": 1, "questions": []}),
])
@respx.mock
def test_failed_expansion_keeps_base(tmp_path, capsys, bad):
    route = respx.post(URL).mock(side_effect=[reply(BASE), bad, reply(more(10))])
    code, doc = run(tmp_path, "--expand", "2")
    assert code == 0
    assert route.call_count == 2  # expansion ends at the first failure
    assert len(doc["questions"][0]["answers"]) == 6
    assert "expansion 1: failed" in capsys.readouterr().err


@respx.mock
def test_failure_in_later_round_keeps_earlier_additions(tmp_path):
    respx.post(URL).mock(side_effect=[reply(BASE), reply(more(10, "А")), httpx.Response(503, text="x")])
    code, doc = run(tmp_path, "--expand", "3")
    assert code == 0 and len(doc["questions"][0]["answers"]) == 16


@respx.mock
def test_text_replaced_when_not_verbatim(tmp_path, capsys):
    wordy = copy.deepcopy(BASE)
    wordy["questions"][0]["text"] = "Назовите предмет с полосками (не считая одежды)"
    respx.post(URL).mock(return_value=reply(wordy))
    code, doc = run(tmp_path, "--expand", "0")
    assert doc["questions"][0]["text"] == f"{IDEA} (не считая одежды)"
    assert "replaced" in capsys.readouterr().err


@respx.mock
def test_text_replaced_without_clarifier(tmp_path):
    wordy = copy.deepcopy(BASE)
    wordy["questions"][0]["text"] = "Что полосатое?"
    respx.post(URL).mock(return_value=reply(wordy))
    assert run(tmp_path, "--expand", "0")[1]["questions"][0]["text"] == IDEA


@respx.mock
def test_clarifier_dropped_when_idea_has_parentheses(tmp_path):
    idea = "Назовите город (на букву К)"
    wordy = copy.deepcopy(BASE)
    wordy["questions"][0]["text"] = "Какой город (К)"
    respx.post(URL).mock(return_value=reply(wordy))
    out = tmp_path / "o.json"
    draft.main(["--idea", idea, "--type", "property", "--expand", "0", "--out", str(out)])
    assert json.loads(out.read_text(encoding="utf-8"))["questions"][0]["text"] == idea


@respx.mock
def test_verbatim_text_with_clarifier_untouched(tmp_path, capsys):
    ok = copy.deepcopy(BASE)
    ok["questions"][0]["text"] = f"{IDEA} (животное)"
    respx.post(URL).mock(return_value=reply(ok))
    assert run(tmp_path, "--expand", "0")[1]["questions"][0]["text"] == f"{IDEA} (животное)"
    assert "replaced" not in capsys.readouterr().err


@respx.mock
def test_task_tells_model_to_keep_idea_verbatim(tmp_path):
    route = respx.post(URL).mock(return_value=reply(BASE))
    run(tmp_path, "--expand", "0")
    task = json.loads(route.calls[0].request.content)["contents"][0]["parts"][0]["text"]
    assert "дословно" in task and "скобках" in task


def test_norm_key():
    assert draft.norm_key("Ёж-Ёжик, ёлка!") == "ежежикелка"


def test_norm_key_unicode_forms():
    assert draft.norm_key("Её") == draft.norm_key("е\u0308е\u0308")  # NFD ё equals NFC ё equals е
    assert draft.norm_key("и\u0306") == draft.norm_key("й") != draft.norm_key("и")


@respx.mock
def test_idea_is_stripped(tmp_path):
    respx.post(URL).mock(return_value=reply(BASE))
    out = tmp_path / "o.json"
    assert draft.main(["--idea", f"  {IDEA}  ", "--type", "property", "--expand", "0", "--out", str(out)]) == 0
    assert json.loads(out.read_text(encoding="utf-8"))["questions"][0]["text"] == IDEA
