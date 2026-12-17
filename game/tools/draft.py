"""Draft questions with Gemini and write a draft JSON file for the editor's /editor/import.

    GEMINI_MODEL=... GEMINI_API_KEY=... python draft.py --idea "Назовите штат США" --type filter --out drafts/states.json
    python draft.py --ideas 10 --type property --out drafts/props.json
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

import httpx

from draft_schema import gemini_response_schema, quality_warnings, validate

API = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
PROMPT_PATH = Path(__file__).parent / "prompts" / "draft_ru.md"
TYPES = ["filter", "property", "wordplay", "category", "specialist"]
TIMEOUT = httpx.Timeout(300.0, connect=15.0)


class DraftError(Exception):
    pass


def build_task(idea: str | None, ideas: int | None, qtype: str) -> str:
    if idea:
        return f"Составь один вопрос типа `{qtype}` по идее: «{idea}». Верни его в `questions` (один элемент)."
    return (
        f"Придумай {ideas} разных вопросов типа `{qtype}` на разные темы и для каждого составь список ответов. "
        f"Верни их в `questions` ({ideas} элементов)."
    )


def generate(client: httpx.Client, model: str, key: str, contents: list[dict], system: str) -> str:
    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": contents,
        "generationConfig": {
            "responseMimeType": "application/json",
            "responseSchema": gemini_response_schema(),
            "temperature": 0.7,
        },
    }
    try:
        resp = client.post(API.format(model=model), json=body, headers={"x-goog-api-key": key}, timeout=TIMEOUT)
    except httpx.HTTPError as e:
        raise DraftError(f"Gemini request failed: {type(e).__name__}: {e}") from e
    if resp.status_code >= 300:
        try:
            detail = resp.json()["error"]["message"]
        except Exception:
            detail = resp.text[:500]
        raise DraftError(f"Gemini returned HTTP {resp.status_code}: {detail}")
    try:
        return resp.json()["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError, ValueError) as e:
        raise DraftError(f"Gemini response had no text candidate: {resp.text[:500]}") from e


def draft(client: httpx.Client, model: str, key: str, task: str) -> dict:
    """Ask for a draft, validate it, and retry once with the errors spelled out."""
    system = PROMPT_PATH.read_text(encoding="utf-8")
    contents = [{"role": "user", "parts": [{"text": task}]}]
    errors: list[str] = []
    for attempt in range(2):
        text = generate(client, model, key, contents, system)
        try:
            doc = json.loads(text)
            if isinstance(doc, dict):
                doc["version"] = 1
            errors = validate(doc)
        except json.JSONDecodeError as e:
            doc, errors = None, [f"not valid JSON: {e}"]
        if not errors:
            return doc
        print(f"attempt {attempt + 1}: draft rejected ({len(errors)} errors): {errors[:3]}", file=sys.stderr)
        contents += [
            {"role": "model", "parts": [{"text": text}]},
            {"role": "user", "parts": [{"text": "Черновик не прошёл проверку. Исправь и верни полный JSON заново. Ошибки:\n" + "\n".join(errors[:20])}]},
        ]
    raise DraftError("draft still invalid after retry: " + "; ".join(errors[:5]))


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--idea", help="question idea, e.g. «Назовите штат США»")
    g.add_argument("--ideas", type=int, help="ask the model for N question ideas of --type")
    p.add_argument("--type", required=True, choices=TYPES)
    p.add_argument("--out", required=True, help="output JSON path")
    args = p.parse_args(argv)

    model, key = os.environ.get("GEMINI_MODEL"), os.environ.get("GEMINI_API_KEY")
    for name, value in (("GEMINI_MODEL", model), ("GEMINI_API_KEY", key)):
        if not value:
            print(f"error: environment variable {name} is required", file=sys.stderr)
            return 2
    if args.ideas is not None and not 1 <= args.ideas <= 50:
        print("error: --ideas must be between 1 and 50", file=sys.stderr)
        return 2

    try:
        with httpx.Client() as client:
            doc = draft(client, model, key, build_task(args.idea, args.ideas, args.type))
    except DraftError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for w in quality_warnings(doc):
        print(f"warning: {w}", file=sys.stderr)
    for q in doc["questions"]:
        counts = {}
        for a in q["answers"]:
            counts[a.get("level", "deep")] = counts.get(a.get("level", "deep"), 0) + 1
        print(f"{out}: «{q['text']}» {len(q['answers'])} answers {counts}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
