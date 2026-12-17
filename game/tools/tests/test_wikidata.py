import json
import threading
import time

import httpx
import respx

import wikidata_import as w
from draft_schema import validate

SPARQL = "https://query.wikidata.org/sparql"
PV = "https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/ru.wikipedia/all-access/user/"


def binding(i, label=True, article=True, alias=None):
    b = {"item": {"type": "uri", "value": f"http://www.wikidata.org/entity/Q{i}"}}
    b["itemLabel"] = {"type": "literal", "xml:lang": "ru", "value": f"Штат {i}"} if label else {"type": "literal", "xml:lang": "en", "value": f"Q{i}"}
    if article:
        b["article"] = {"type": "uri", "value": f"https://ru.wikipedia.org/wiki/%D0%A8%D1%82%D0%B0%D1%82_{i}"}
    if alias:
        b["alias"] = {"type": "literal", "xml:lang": "ru", "value": alias}
    return b


def sparql_reply(bindings):
    return httpx.Response(200, json={"results": {"bindings": bindings}})


def views_reply(n):
    return httpx.Response(200, json={"items": [{"views": n // 2}, {"views": n - n // 2}]})


def test_assign_levels_bands_for_50():
    ranked = [w.Item(f"Q{i}", f"Штат {i}", [], 1000 - i) for i in range(50)]
    levels = [i.level for i in w.assign_levels(ranked)]
    assert [levels.count(x) for x in ("obvious", "solid", "rare", "deep", "gem")] == [8, 30, 3, 9, 0]
    assert levels[:8] == ["obvious"] * 8 and levels[8:38] == ["solid"] * 30


@respx.mock
def test_import_50_items_end_to_end(tmp_path):
    respx.get(SPARQL).mock(return_value=sparql_reply([binding(i, alias=f"Алиас {i}") for i in range(50)]))
    # views descend with i, so rank == index
    respx.get(url__startswith=PV).mock(side_effect=lambda req: views_reply(10_000 - int(req.url.path.split("/user/")[1].split("/")[0].split("_")[1]) * 100))
    q = tmp_path / "q.rq"
    q.write_text("SELECT ?item ?itemLabel ?article ?alias WHERE {}", encoding="utf-8")
    out = tmp_path / "x.json"
    code = w.main(["--sparql", str(q), "--question", "Назовите штат", "--type", "filter", "--out", str(out), "--today", "2026-12-17"])
    assert code == 0
    doc = json.loads(out.read_text(encoding="utf-8"))
    assert validate(doc) == []
    answers = doc["questions"][0]["answers"]
    assert len(answers) == 50
    levels = [a["level"] for a in answers]
    assert [levels.count(x) for x in ("obvious", "solid", "rare", "deep", "gem")] == [8, 30, 3, 9, 0]
    assert answers[0]["text"] == "Штат 0" and answers[0]["aliases"] == ["Алиас 0"]
    assert "ru.wikipedia" in answers[0]["reason"]


@respx.mock
def test_user_agent_and_365_day_window(tmp_path):
    sp = respx.get(SPARQL).mock(return_value=sparql_reply([binding(1)]))
    pv = respx.get(url__startswith=PV).mock(return_value=views_reply(10))
    q = tmp_path / "q.rq"
    q.write_text("SELECT ...", encoding="utf-8")
    w.main(["--sparql", str(q), "--question", "Q", "--type", "filter", "--out", str(tmp_path / "o.json"), "--today", "2026-12-17"])
    ua = sp.calls[0].request.headers["user-agent"]
    assert ua and "python-httpx" not in ua.lower().split("/")[0]
    assert pv.calls[0].request.headers["user-agent"] == ua
    assert sp.calls[0].request.headers["accept"] == "application/sparql-results+json"
    assert pv.calls[0].request.url.path.endswith("/daily/20251217/20261216")


@respx.mock
def test_drops_items_without_ru_label_and_zero_views_without_article(tmp_path):
    respx.get(SPARQL).mock(return_value=sparql_reply([binding(1), binding(2, label=False), binding(3, article=False), binding(1, alias="Дубль")]))
    pv = respx.get(url__startswith=PV).mock(return_value=views_reply(500))
    items = w.fetch_items(httpx.Client(), "SELECT")
    assert [i.label for i in items] == ["Штат 1", "Штат 3"]
    assert items[0].aliases == ["Дубль"]
    assert items[1].title is None
    ranked = w.rank_items(httpx.Client(), items, today=__import__("datetime").date(2026, 12, 17))
    assert [i.label for i in ranked] == ["Штат 1", "Штат 3"] and ranked[1].views == 0
    assert pv.call_count == 1


@respx.mock
def test_pageviews_retry_on_429_and_404_is_zero():
    sleeps = []
    calls = {"n": 0}

    def handler(req):
        calls["n"] += 1
        if "%D0%A8%D1%82%D0%B0%D1%82_1" in str(req.url) or "Штат_1" in req.url.path:
            return httpx.Response(404)
        if calls["n"] < 3:
            return httpx.Response(429, headers={"Retry-After": "1"})
        return views_reply(40)

    respx.get(url__startswith=PV).mock(side_effect=handler)
    c = httpx.Client()
    assert w.pageviews(c, "Штат_1", "20251217", "20261216", sleep=sleeps.append) == 0
    calls["n"] = 0
    assert w.pageviews(c, "Штат_2", "20251217", "20261216", sleep=sleeps.append) == 40
    assert len(sleeps) == 2


@respx.mock
def test_concurrency_capped_at_4():
    live = {"now": 0, "max": 0}
    lock = threading.Lock()

    def handler(req):
        with lock:
            live["now"] += 1
            live["max"] = max(live["max"], live["now"])
        time.sleep(0.02)
        with lock:
            live["now"] -= 1
        return views_reply(10)

    respx.get(url__startswith=PV).mock(side_effect=handler)
    items = [w.Item(f"Q{i}", f"Штат {i}", [], 0, title=f"Штат_{i}") for i in range(20)]
    w.rank_items(httpx.Client(), items, today=__import__("datetime").date(2026, 12, 17))
    assert live["max"] <= 4


@respx.mock
def test_sparql_non_2xx_is_clear_error(tmp_path, capsys):
    respx.get(SPARQL).mock(return_value=httpx.Response(500, text="boom"))
    q = tmp_path / "q.rq"
    q.write_text("SELECT", encoding="utf-8")
    assert w.main(["--sparql", str(q), "--question", "Q", "--type", "filter", "--out", str(tmp_path / "o.json")]) == 1
    assert "500" in capsys.readouterr().err


@respx.mock
def test_query_without_article_fails(tmp_path, capsys):
    respx.get(SPARQL).mock(return_value=sparql_reply([binding(i, article=False) for i in range(5)]))
    pv = respx.get(url__startswith=PV).mock(return_value=views_reply(1))
    q = tmp_path / "q.rq"
    q.write_text("SELECT", encoding="utf-8")
    out = tmp_path / "o.json"
    assert w.main(["--sparql", str(q), "--question", "Q", "--type", "filter", "--out", str(out)]) == 1
    assert "?article" in capsys.readouterr().err and not out.exists() and pv.call_count == 0


@respx.mock
def test_warns_when_most_items_lack_article(tmp_path, capsys):
    respx.get(SPARQL).mock(return_value=sparql_reply([binding(0), binding(1, article=False), binding(2, article=False)]))
    respx.get(url__startswith=PV).mock(return_value=views_reply(1))
    q = tmp_path / "q.rq"
    q.write_text("SELECT", encoding="utf-8")
    assert w.main(["--sparql", str(q), "--question", "Q", "--type", "filter", "--out", str(tmp_path / "o.json")]) == 0
    assert "2 of 3" in capsys.readouterr().err
