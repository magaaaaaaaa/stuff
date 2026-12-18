import json
from pathlib import Path

import httpx
import pytest
import respx

import pack
from draft_schema import validate

URL = "https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent"


def reply(doc):
    return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(doc, ensure_ascii=False)}]}}]})


def doc_for(request):
    """Echo the idea from the task back as a valid draft."""
    task = json.loads(request.content)["contents"][0]["parts"][0]["text"]
    idea = task.split("«")[1].split("»")[0]
    return reply({"version": 1, "questions": [{"text": idea, "type": "filter", "answers": [
        {"text": f"{idea} 1", "level": "obvious"}, {"text": f"{idea} 2", "level": "rare"},
        {"text": f"{idea} 3", "level": "gem", "note": "n"},
    ]}]})


@pytest.fixture(autouse=True)
def env(monkeypatch):
    monkeypatch.setattr(pack, "RETRY_DELAY", 0)
    monkeypatch.setenv("GEMINI_MODEL", "test-model")
    monkeypatch.setenv("GEMINI_API_KEY", "dummy")


def tsv(tmp_path, text):
    p = tmp_path / "ideas.tsv"
    p.write_text(text, encoding="utf-8")
    return str(p)


IDEAS = "# comment\n\nfilter\tАльфа\nfilter\tБета\n  \nfilter\tГамма\n"


@respx.mock
def test_builds_pack_in_order(tmp_path, capsys):
    respx.post(URL).mock(side_effect=doc_for)
    out = tmp_path / "out"
    assert pack.main([tsv(tmp_path, IDEAS), str(out), "--jobs", "3", "--expand", "0"]) == 0
    assert sorted(p.name for p in (out / "drafts").iterdir()) == ["001.json", "002.json", "003.json"]
    doc = json.loads((out / "pack.json").read_text(encoding="utf-8"))
    assert validate(doc) == []
    assert [q["text"] for q in doc["questions"]] == ["Альфа", "Бета", "Гамма"]
    assert "3 questions" in capsys.readouterr().out


@respx.mock
def test_resumes_and_skips_existing(tmp_path):
    out = tmp_path / "out"
    (out / "drafts").mkdir(parents=True)
    existing = {"idea": "Бета", "ideaType": "filter", "expandVer": __import__("draft").EXPAND_VERSION, "version": 1, "questions": [{"text": "Бета", "type": "filter", "answers": [{"text": "Старый", "level": "gem", "note": "n"}]}]}
    (out / "drafts" / "002.json").write_text(json.dumps(existing, ensure_ascii=False), encoding="utf-8")
    route = respx.post(URL).mock(side_effect=doc_for)
    assert pack.main([tsv(tmp_path, IDEAS), str(out), "--expand", "0"]) == 0
    assert route.call_count == 2
    doc = json.loads((out / "pack.json").read_text(encoding="utf-8"))
    assert [q["text"] for q in doc["questions"]] == ["Альфа", "Бета", "Гамма"]
    assert doc["questions"][1]["answers"][0]["text"] == "Старый"


@respx.mock
def test_retries_once_then_reports_failure(tmp_path, capsys):
    def side(request):
        task = json.loads(request.content)["contents"][0]["parts"][0]["text"]
        return httpx.Response(500, json={"error": {"message": "boom"}}) if "Бета" in task else doc_for(request)

    route = respx.post(URL).mock(side_effect=side)
    out = tmp_path / "out"
    code = pack.main([tsv(tmp_path, IDEAS), str(out), "--jobs", "1", "--expand", "0"])
    assert code == 1
    assert route.call_count == 4  # two good ideas + the failing one twice
    doc = json.loads((out / "pack.json").read_text(encoding="utf-8"))
    assert [q["text"] for q in doc["questions"]] == ["Альфа", "Гамма"]
    assert not (out / "drafts" / "002.json").exists()
    printed = capsys.readouterr()
    assert "FAILED 1 of 3" in printed.out and "Бета" in printed.out and "boom" in printed.out
    assert "dummy" not in printed.out + printed.err


@respx.mock
def test_failed_idea_succeeds_on_retry(tmp_path):
    state = {"n": 0}

    def side(request):
        state["n"] += 1
        return httpx.Response(500, text="x") if state["n"] == 1 else doc_for(request)

    respx.post(URL).mock(side_effect=side)
    assert pack.main([tsv(tmp_path, "filter\tАльфа\n"), str(tmp_path / "o"), "--expand", "0"]) == 0


@respx.mock
def test_summary_table_has_counts(tmp_path, capsys):
    respx.post(URL).mock(side_effect=doc_for)
    pack.main([tsv(tmp_path, "filter\tАльфа\n"), str(tmp_path / "o"), "--expand", "0"])
    out = capsys.readouterr().out
    assert "answers" in out and "'obvious': 1" in out and "'gem': 1" in out


def test_bad_line_is_an_error(tmp_path, capsys):
    assert pack.main([tsv(tmp_path, "nonsense\tx\n"), str(tmp_path / "o")]) == 2
    assert pack.main([tsv(tmp_path, "filter only\n"), str(tmp_path / "o")]) == 2


@respx.mock
def test_pack_json_has_no_idea_fields(tmp_path):
    respx.post(URL).mock(side_effect=doc_for)
    out = tmp_path / "out"
    pack.main([tsv(tmp_path, "filter\tАльфа\n"), str(out), "--expand", "0"])
    assert json.loads((out / "drafts" / "001.json").read_text(encoding="utf-8"))["idea"] == "Альфа"
    assert set(json.loads((out / "pack.json").read_text(encoding="utf-8"))) == {"version", "questions"}


@respx.mock
@pytest.mark.parametrize("content", ["", "{broken", "[]", '{"version": 1, "questions": []}'])
def test_corrupt_resumed_file_is_redrafted(tmp_path, content):
    out = tmp_path / "out"
    (out / "drafts").mkdir(parents=True)
    (out / "drafts" / "001.json").write_text(content, encoding="utf-8")
    route = respx.post(URL).mock(side_effect=doc_for)
    assert pack.main([tsv(tmp_path, "filter\tАльфа\n"), str(out), "--expand", "0"]) == 0
    assert route.call_count == 1
    assert [q["text"] for q in json.loads((out / "pack.json").read_text(encoding="utf-8"))["questions"]] == ["Альфа"]


@respx.mock
def test_corrupt_file_and_failing_api_reports_failure_not_crash(tmp_path, capsys):
    out = tmp_path / "out"
    (out / "drafts").mkdir(parents=True)
    (out / "drafts" / "001.json").write_text("{broken", encoding="utf-8")
    respx.post(URL).mock(return_value=httpx.Response(500, text="x"))
    assert pack.main([tsv(tmp_path, "filter\tАльфа\n"), str(out), "--expand", "0"]) == 1
    assert "FAILED 1 of 1" in capsys.readouterr().out


@respx.mock
def test_changed_idea_is_redrafted(tmp_path):
    out = tmp_path / "out"
    route = respx.post(URL).mock(side_effect=doc_for)
    pack.main([tsv(tmp_path, "filter\tАльфа\n"), str(out), "--expand", "0"])
    assert route.call_count == 1
    assert pack.main([tsv(tmp_path, "filter\tДельта\n"), str(out), "--expand", "0"]) == 0
    assert route.call_count == 2
    assert json.loads((out / "pack.json").read_text(encoding="utf-8"))["questions"][0]["text"] == "Дельта"
    # an unchanged rerun makes no calls
    pack.main([tsv(tmp_path, "filter\tДельта\n"), str(out), "--expand", "0"])
    assert route.call_count == 2


# ---- P2: per-idea expand column -----------------------------------------------------------------------------------

def counting(request):
    """Draft replies are an echo; verify replies are empty. Expansion turns add nothing."""
    if "invalid" in json.loads(request.content)["generationConfig"]["responseSchema"]["properties"]:
        return reply({"invalid": []})
    task = json.loads(request.content)["contents"][-1]["parts"][0]["text"]
    if "«" not in task:  # an expansion turn
        return reply({"version": 1, "questions": [{"text": "x", "type": "filter", "answers": []}]})
    return doc_for(request)


def test_read_ideas_parses_optional_expand(tmp_path):
    text = "filter\tА\nfilter\tБ\t0\nfilter\tВ\t5\n"
    assert pack.read_ideas(Path(tsv(tmp_path, text))) == [("filter", "А", None), ("filter", "Б", 0), ("filter", "В", 5)]


@pytest.mark.parametrize("col", ["6", "-1", "x", "", "1\t2"])
def test_read_ideas_rejects_bad_expand(tmp_path, col):
    with pytest.raises(ValueError):
        pack.read_ideas(Path(tsv(tmp_path, f"filter\tА\t{col}\n")))


@respx.mock
def test_per_idea_expand_overrides_global(tmp_path):
    route = respx.post(URL).mock(side_effect=counting)
    out = tmp_path / "out"
    assert pack.main([tsv(tmp_path, "filter\tАльфа\t0\nfilter\tБета\n"), str(out), "--jobs", "1", "--expand", "1"]) == 0
    # Альфа: 1 call (expand 0); Бета: draft + 1 expansion turn (adds nothing, so no verify)
    assert route.call_count == 3
    d = json.loads((out / "drafts" / "001.json").read_text(encoding="utf-8"))
    assert d["expand"] == 0
    assert "expand" not in json.loads((out / "drafts" / "002.json").read_text(encoding="utf-8"))
    assert set(json.loads((out / "pack.json").read_text(encoding="utf-8"))) == {"version", "questions"}


@respx.mock
def test_changed_expand_column_redrafts_on_resume(tmp_path):
    route = respx.post(URL).mock(side_effect=counting)
    out = tmp_path / "out"
    pack.main([tsv(tmp_path, "filter\tАльфа\t0\n"), str(out), "--expand", "0"])
    assert route.call_count == 1
    pack.main([tsv(tmp_path, "filter\tАльфа\t0\n"), str(out), "--expand", "0"])
    assert route.call_count == 1  # unchanged: skipped
    assert pack.main([tsv(tmp_path, "filter\tАльфа\t1\n"), str(out), "--expand", "0"]) == 0
    assert route.call_count == 3  # redrafted with one expansion turn
    pack.main([tsv(tmp_path, "filter\tАльфа\n"), str(out), "--expand", "0"])
    assert route.call_count == 4  # column removed: redrafted again


@respx.mock
def test_unstamped_or_old_version_draft_is_redrafted_and_stamp_stripped(tmp_path):
    import draft
    out = tmp_path / "out"
    route = respx.post(URL).mock(side_effect=counting)
    pack.main([tsv(tmp_path, "filter\tАльфа\n"), str(out), "--expand", "0"])
    f = out / "drafts" / "001.json"
    d = json.loads(f.read_text(encoding="utf-8"))
    assert d["expandVer"] == draft.EXPAND_VERSION
    assert set(json.loads((out / "pack.json").read_text(encoding="utf-8"))) == {"version", "questions"}
    for mutate in (lambda d: d.pop("expandVer"), lambda d: d.update(expandVer=d["expandVer"] - 1)):
        mutate(d)
        f.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
        before = route.call_count
        pack.main([tsv(tmp_path, "filter\tАльфа\n"), str(out), "--expand", "0"])
        assert route.call_count == before + 1
        d = json.loads(f.read_text(encoding="utf-8"))


def test_merge_only_makes_no_requests_and_reports_missing(tmp_path, monkeypatch, capsys):
    monkeypatch.delenv("GEMINI_MODEL")
    monkeypatch.delenv("GEMINI_API_KEY")
    out = tmp_path / "o"
    (out / "drafts").mkdir(parents=True)
    body = {"version": 1, "questions": [{"text": "Альфа", "type": "filter", "answers": [
        {"text": "А1", "level": "obvious"}, {"text": "А2", "level": "gem", "note": "n"}]}]}
    stamped = {**body, "idea": "Альфа", "ideaType": "filter", "expandVer": pack.draft.EXPAND_VERSION}
    (out / "drafts" / "001.json").write_text(json.dumps(stamped, ensure_ascii=False), encoding="utf-8")
    with respx.mock(assert_all_called=False) as mock:
        route = mock.post(URL)
        code = pack.main([tsv(tmp_path, "filter\tАльфа\nfilter\tБета\n"), str(out), "--merge-only"])
    assert code == 1
    assert not route.called
    assert json.loads((out / "pack.json").read_text(encoding="utf-8"))["questions"] == body["questions"]
    assert "no draft file" in capsys.readouterr().out
