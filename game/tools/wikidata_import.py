"""Build a draft file from a Wikidata SPARQL query, levelled by ru.wikipedia pageviews.

    python wikidata_import.py --sparql q.rq --question "Назовите штат США" --type filter --out drafts/x.json

The query selects `?item ?itemLabel` (Russian labels, e.g. SERVICE wikibase:label { bd:serviceParam wikibase:language "ru". }).
Required: `?article` (the ru.wikipedia URL, OPTIONAL { ?article schema:about ?item; schema:isPartOf <https://ru.wikipedia.org/> }),
without it there are no pageviews and levels would be meaningless: the run fails if no item has an article, and
warns if more than half have none (those items count as 0 views and sort last).
Optional: `?alias` (skos:altLabel@ru, one row per alias; `|`-separated values also work).
Levels by rank: top 8 obvious, next 30 solid, then 25% (floor) of the remainder rare, the rest deep. No gem: the editor picks it.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.parse import quote, unquote, urlparse

import httpx

from draft_schema import validate

SPARQL_URL = "https://query.wikidata.org/sparql"
PAGEVIEWS_URL = "https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/ru.wikipedia/all-access/user/{title}/daily/{start}/{end}"
USER_AGENT = "RarityDailyContentTools/0.1 (trivia content drafting script; httpx)"
TIMEOUT = httpx.Timeout(60.0, connect=15.0)
CONCURRENCY = 4
MAX_RETRIES = 5
N_OBVIOUS, N_SOLID, RARE_SHARE = 8, 30, 0.25
MAX_ANSWERS = 2000  # draft.schema.json limit
TYPES = ["filter", "property", "wordplay", "category", "specialist"]


@dataclass
class Item:
    qid: str
    label: str
    aliases: list[str] = field(default_factory=list)
    views: int = 0
    title: str | None = None  # ru.wikipedia article title, URL-decoded, with underscores
    level: str = "deep"


class ImportError_(Exception):
    pass


def _get(client: httpx.Client, url: str, **kw) -> httpx.Response:
    try:
        return client.get(url, headers={"User-Agent": USER_AGENT, **kw.pop("headers", {})}, timeout=TIMEOUT, **kw)
    except httpx.HTTPError as e:
        raise ImportError_(f"request to {urlparse(url).netloc} failed: {type(e).__name__}: {e}") from e


def fetch_items(client: httpx.Client, query: str) -> list[Item]:
    resp = _get(client, SPARQL_URL, params={"query": query}, headers={"Accept": "application/sparql-results+json"})
    if resp.status_code >= 300:
        raise ImportError_(f"SPARQL endpoint returned HTTP {resp.status_code}: {resp.text[:300]}")
    try:
        rows = resp.json()["results"]["bindings"]
    except (ValueError, KeyError) as e:
        raise ImportError_("SPARQL response is not SPARQL JSON results") from e
    items: dict[str, Item] = {}
    for row in rows:
        qid = row["item"]["value"].rsplit("/", 1)[-1]
        label = row.get("itemLabel", {})
        # The label service falls back to the Q-id (no language tag) when there is no Russian label.
        if label.get("xml:lang") != "ru" or not label.get("value", "").strip() or re.fullmatch(r"Q\d+", label["value"]):
            continue
        item = items.setdefault(qid, Item(qid, label["value"].strip()))
        article = row.get("article", {}).get("value", "")
        if item.title is None and "ru.wikipedia.org/wiki/" in article:
            item.title = unquote(article.split("/wiki/", 1)[1]).replace(" ", "_")
        for alias in re.split(r"\|", row.get("alias", {}).get("value", "")):
            alias = alias.strip()
            if alias and alias != item.label and alias not in item.aliases:
                item.aliases.append(alias)
    seen: set[str] = set()
    result = []
    for it in items.values():  # one answer per label
        if it.label.lower() not in seen:
            seen.add(it.label.lower())
            result.append(it)
    return result


def pageviews(client: httpx.Client, title: str, start: str, end: str, sleep=time.sleep) -> int:
    url = PAGEVIEWS_URL.format(title=quote(title, safe=""), start=start, end=end)
    for attempt in range(MAX_RETRIES):
        resp = _get(client, url)
        if resp.status_code == 404:
            return 0  # no data for the article in the window
        if resp.status_code == 429 or resp.status_code >= 500:
            try:
                wait = float(resp.headers.get("Retry-After", ""))
            except ValueError:
                wait = 0.0
            sleep(max(wait, 2.0**attempt))
            continue
        if resp.status_code >= 300:
            raise ImportError_(f"pageviews for {title!r}: HTTP {resp.status_code}")
        return sum(i["views"] for i in resp.json().get("items", []))
    raise ImportError_(f"pageviews for {title!r}: still throttled/failing after {MAX_RETRIES} attempts")


def rank_items(client: httpx.Client, items: list[Item], today: date | None = None, sleep=time.sleep) -> list[Item]:
    """Fill in 365-day views (<= 4 requests in flight) and sort by views desc; no-article items last."""
    end = (today or date.today()) - timedelta(days=1)
    start = end - timedelta(days=364)
    with_article = [i for i in items if i.title]

    def work(it: Item) -> None:
        it.views = pageviews(client, it.title, start.strftime("%Y%m%d"), end.strftime("%Y%m%d"), sleep)

    with ThreadPoolExecutor(max_workers=CONCURRENCY) as pool:
        list(pool.map(work, with_article))
    return sorted(items, key=lambda i: (-i.views, i.label))


def assign_levels(ranked: list[Item]) -> list[Item]:
    rest = len(ranked) - N_OBVIOUS - N_SOLID
    n_rare = int(max(rest, 0) * RARE_SHARE)
    for rank, it in enumerate(ranked):
        if rank < N_OBVIOUS:
            it.level = "obvious"
        elif rank < N_OBVIOUS + N_SOLID:
            it.level = "solid"
        elif rank < N_OBVIOUS + N_SOLID + n_rare:
            it.level = "rare"
        else:
            it.level = "deep"
    return ranked


def to_draft(ranked: list[Item], question: str, qtype: str) -> dict:
    answers = []
    for it in ranked[:MAX_ANSWERS]:
        a: dict = {"text": it.label, "level": it.level, "reason": f"ru.wikipedia, просмотров за 365 дней: {it.views}"}
        if it.aliases:
            a["aliases"] = it.aliases[:50]
        answers.append(a)
    notes = f"Wikidata (SPARQL) + просмотры ru.wikipedia за 365 дней; уровни по рангу, жемчужину выбирает редактор. Элементов: {len(ranked)}."
    return {"version": 1, "questions": [{"text": question, "type": qtype, "sourceNotes": notes, "answers": answers}]}


def check_articles(items: list[Item]) -> None:
    missing = sum(1 for i in items if not i.title)
    if missing == len(items):
        raise ImportError_("query must select ?article (the ru.wikipedia URL): no item has an article, so levels would be meaningless")
    if missing * 2 > len(items):
        print(f"warning: {missing} of {len(items)} items have no ru.wikipedia article and get 0 views", file=sys.stderr)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--sparql", required=True, help="file with the SPARQL query")
    p.add_argument("--question", required=True)
    p.add_argument("--type", required=True, choices=TYPES)
    p.add_argument("--out", required=True)
    p.add_argument("--today", help="YYYY-MM-DD, for reproducible pageview windows (default: today)")
    args = p.parse_args(argv)
    today = datetime.strptime(args.today, "%Y-%m-%d").date() if args.today else None
    try:
        query = Path(args.sparql).read_text(encoding="utf-8")
        with httpx.Client() as client:
            items = fetch_items(client, query)
            if not items:
                raise ImportError_("query returned no items with a Russian label")
            check_articles(items)
            ranked = assign_levels(rank_items(client, items, today))
    except (ImportError_, OSError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    doc = to_draft(ranked, args.question, args.type)
    errors = validate(doc)
    if errors:
        print("error: generated draft is invalid: " + "; ".join(errors[:5]), file=sys.stderr)
        return 1
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{out}: {len(doc['questions'][0]['answers'])} answers")
    return 0


if __name__ == "__main__":
    sys.exit(main())
