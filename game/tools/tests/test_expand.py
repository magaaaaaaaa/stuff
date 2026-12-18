import copy
import json
import re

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


def verify_reply(*invalid):
    """Items are a text, or an (index, text) pair."""
    return reply({"invalid": [({"index": i[0], "text": i[1]} if isinstance(i, tuple) else {"text": i}) | {"reason": "не подходит"} for i in invalid]})


def is_verify(request):
    return "invalid" in json.loads(request.content)["generationConfig"]["responseSchema"]["properties"]


def scripted(draft_replies, verify_replies=()):
    """Mock side_effect: verify calls (recognised by their schema) take from verify_replies, default none invalid."""
    drafts, verifies = iter(draft_replies), iter(verify_replies)

    def side(request):
        if is_verify(request):
            r = next(verifies, None)
            return verify_reply() if r is None else r
        return next(drafts)

    return side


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
    route = respx.post(URL).mock(side_effect=scripted([reply(BASE), reply(extra), reply(more(0))]))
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
    assert "Зебра" in last and "Окапи" in last
    assert route.call_count == 4  # base, turn 1 (+6), its verify, turn 2 (adds 0, no verify) and stop


@respx.mock
def test_runs_requested_rounds_and_stops_early(tmp_path):
    route = respx.post(URL).mock(side_effect=scripted([reply(BASE), reply(more(10, "А")), reply(more(3, "Б")), reply(more(10, "В"))]))
    code, doc = run(tmp_path, "--expand", "3")
    assert code == 0
    assert route.call_count == 5  # base + 2 x (turn, verify); turn 2 added only 3 (< 5): stop
    assert len(doc["questions"][0]["answers"]) == 6 + 10 + 3


@respx.mock
def test_expand_zero_makes_one_call(tmp_path):
    route = respx.post(URL).mock(return_value=reply(BASE))
    code, doc = run(tmp_path, "--expand", "0")
    assert code == 0 and route.call_count == 1
    assert len(doc["questions"][0]["answers"]) == 6


@respx.mock
def test_default_expand_is_two(tmp_path):
    route = respx.post(URL).mock(side_effect=scripted([reply(BASE), reply(more(10, "А")), reply(more(10, "Б")), reply(more(10, "В"))]))
    run(tmp_path)
    assert route.call_count == 5  # base + 2 x (turn, verify)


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
    route = respx.post(URL).mock(side_effect=scripted([reply(BASE), bad, reply(more(10))]))
    code, doc = run(tmp_path, "--expand", "2")
    assert code == 0
    assert route.call_count == 2  # expansion ends at the first failure
    assert len(doc["questions"][0]["answers"]) == 6
    assert "expansion 1: failed" in capsys.readouterr().err


@respx.mock
def test_failure_in_later_round_keeps_earlier_additions(tmp_path):
    respx.post(URL).mock(side_effect=scripted([reply(BASE), reply(more(10, "А")), httpx.Response(503, text="x")]))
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


# ---- P2: safe expansion -------------------------------------------------------------------------------------------

def texts_of(doc):
    return [a["text"] for a in doc["questions"][0]["answers"]]


@respx.mock
def test_empty_expansion_turn_stops(tmp_path):
    route = respx.post(URL).mock(side_effect=scripted([reply(BASE), reply(more(0)), reply(more(10))]))
    code, doc = run(tmp_path, "--expand", "3")
    assert code == 0 and route.call_count == 2  # no verify call for nothing, no third turn
    assert texts_of(doc) == texts_of(BASE)


@respx.mock
def test_verify_drops_invalid_answers(tmp_path, capsys):
    route = respx.post(URL).mock(side_effect=scripted(
        [reply(BASE), reply(more(10, "А"))],
        [verify_reply((2, "что-то другое"), "а 3")],  # index wins over text; text matches case-insensitively
    ))
    code, doc = run(tmp_path, "--expand", "1")
    assert code == 0
    assert texts_of(doc) == texts_of(BASE) + [f"А {i}" for i in (0, 2, 4, 5, 6, 7, 8, 9)]
    assert "expansion 1: +10, verify dropped 2 → +8" in capsys.readouterr().err
    assert validate(doc) == []


@respx.mock
def test_verify_request_is_fresh_and_sees_only_new_answers(tmp_path):
    route = respx.post(URL).mock(side_effect=scripted([reply(BASE), reply(more(6, "Н"))]))
    run(tmp_path, "--expand", "1")
    verify = [c.request for c in route.calls if is_verify(c.request)]
    assert len(verify) == 1
    body = json.loads(verify[0].content)
    assert [c["role"] for c in body["contents"]] == ["user"]
    text = body["contents"][0]["parts"][0]["text"]
    assert IDEA in text and all(f"{i + 1}. Н {i}" in text for i in range(6))
    assert "Зебра" not in text and "Окапи" not in text
    assert route.calls[2].request.url == route.calls[1].request.url  # same model endpoint
    schema = body["generationConfig"]["responseSchema"]
    assert set(schema["properties"]) == {"invalid"}
    assert set(schema["properties"]["invalid"]["items"]["properties"]) == {"index", "text", "reason"}


@respx.mock
def test_verify_sees_clarifier_in_text(tmp_path):
    base = copy.deepcopy(BASE)
    base["questions"][0]["text"] = f"{IDEA} (животное)"
    route = respx.post(URL).mock(side_effect=scripted([reply(base), reply(more(6, "Н"))]))
    run(tmp_path, "--expand", "1")
    verify = [c.request for c in route.calls if is_verify(c.request)][0]
    assert f"{IDEA} (животное)" in json.loads(verify.content)["contents"][0]["parts"][0]["text"]


@pytest.mark.parametrize("bad", [
    httpx.Response(500, json={"error": {"message": "boom"}}),
    httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "not json"}]}}]}),
    reply({"nothing": []}),
])
@respx.mock
def test_verify_failure_discards_turn_but_keeps_earlier_turns(tmp_path, capsys, bad):
    route = respx.post(URL).mock(side_effect=scripted(
        [reply(BASE), reply(more(10, "А")), reply(more(10, "Б")), reply(more(10, "В"))],
        [verify_reply(), bad],
    ))
    code, doc = run(tmp_path, "--expand", "3")
    assert code == 0
    assert texts_of(doc) == texts_of(BASE) + [f"А {i}" for i in range(10)]  # turn 2 dropped, turn 3 never made
    assert route.call_count == 5
    assert "verify failed" in capsys.readouterr().err


@respx.mock
def test_verify_failure_on_first_turn_keeps_base(tmp_path):
    respx.post(URL).mock(side_effect=scripted([reply(BASE), reply(more(10))], [httpx.Response(500, text="x")]))
    code, doc = run(tmp_path, "--expand", "2")
    assert code == 0 and texts_of(doc) == texts_of(BASE)


@respx.mock
def test_early_stop_applies_after_verify(tmp_path):
    route = respx.post(URL).mock(side_effect=scripted(
        [reply(BASE), reply(more(8, "А")), reply(more(10, "Б"))],
        [verify_reply("А 0", "А 1", "А 2", "А 3", "А 4")],
    ))
    code, doc = run(tmp_path, "--expand", "3")
    assert len(texts_of(doc)) == 6 + 3  # 8 proposed, 5 dropped: +3 (< 5) is kept but ends expansion
    assert route.call_count == 3


def test_expansion_prompt_has_no_minimum_and_allows_empty():
    p = draft.expansion_request(["Зебра", "Тигр"])
    assert not re.search(r"не менее|минимум|at least|\b60\b", p)
    assert "пустой" in p and "80" in p and "Зебра; Тигр" in p
    for word in ("алиас", "истор", "вымышл"):
        assert word in p


def test_verify_prompt_mentions_criteria():
    p = draft.verify_request("Назовите штат США", ["Бостон"])
    assert "Назовите штат США" in p and "Бостон" in p


@respx.mock
def test_expansion_schema_allows_empty_answers(tmp_path):
    route = respx.post(URL).mock(side_effect=scripted([reply(BASE), reply(more(0))]))
    run(tmp_path, "--expand", "1")
    first = json.loads(route.calls[0].request.content)["generationConfig"]["responseSchema"]
    turn = json.loads(route.calls[1].request.content)["generationConfig"]["responseSchema"]
    assert first["properties"]["questions"]["items"]["properties"]["answers"]["minItems"] == 1
    assert "minItems" not in turn["properties"]["questions"]["items"]["properties"]["answers"]


@respx.mock
def test_verify_naming_unknown_answer_fails_the_turn(tmp_path, capsys):
    route = respx.post(URL).mock(side_effect=scripted([reply(BASE), reply(more(10, "А")), reply(more(10, "Б"))],
                                                      [verify_reply((99, "Совсем другое"))]))
    code, doc = run(tmp_path, "--expand", "3")
    assert code == 0 and texts_of(doc) == texts_of(BASE) and route.call_count == 3
    assert "verify failed" in capsys.readouterr().err


@respx.mock
def test_aliases_of_new_answers_are_stripped(tmp_path):
    new = doc_of([ans("Новый %d" % i, aliases=["Псевдоним %d" % i]) for i in range(6)])
    respx.post(URL).mock(side_effect=scripted([reply(BASE), reply(new)]))
    code, doc = run(tmp_path, "--expand", "1")
    added = doc["questions"][0]["answers"][6:]
    assert len(added) == 6 and all("aliases" not in a for a in added)
    assert any("aliases" in a for a in doc["questions"][0]["answers"][:6])  # base untouched


@respx.mock
def test_verify_uses_temperature_zero_and_expansion_does_not(tmp_path):
    route = respx.post(URL).mock(side_effect=scripted([reply(BASE), reply(more(6, "Н"))]))
    run(tmp_path, "--expand", "1")
    temps = {is_verify(c.request): json.loads(c.request.content)["generationConfig"]["temperature"] for c in route.calls}
    assert temps[True] == 0 and temps[False] == 0.7


@respx.mock
def test_cap_and_rejected_not_replayed(tmp_path):
    route = respx.post(URL).mock(side_effect=scripted(
        [reply(BASE), reply(more(100, "А")), reply(more(0))],
        [verify_reply((1, "А 0"))]))
    code, doc = run(tmp_path, "--expand", "2")
    assert len(texts_of(doc)) == 6 + 79  # 80 proposed (capped), one rejected
    last = json.loads(route.calls[-1].request.content)
    assert [c["role"] for c in last["contents"]] == ["user", "model", "user"]  # turn 1's reply is not replayed
    prompt = last["contents"][-1]["parts"][0]["text"]
    assert "отклонены" in prompt and "А 0" in prompt.split("отклонены")[1]
