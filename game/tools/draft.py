"""Draft questions with Gemini and write a draft JSON file for the editor's /editor/import.

    GEMINI_MODEL=... GEMINI_API_KEY=... python draft.py --idea "Назовите штат США" --type filter --out drafts/states.json
    python draft.py --ideas 10 --type property --out drafts/props.json
"""
from __future__ import annotations

import argparse
import copy
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

import httpx

from draft_schema import gemini_response_schema, quality_warnings, validate

API = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
PROMPT_PATH = Path(__file__).parent / "prompts" / "draft_ru.md"
TYPES = ["filter", "property", "wordplay", "category", "specialist"]
TIMEOUT = httpx.Timeout(300.0, connect=15.0)


class DraftError(Exception):
    pass


MAX_EXPAND = 5
MIN_NEW_ANSWERS = 5  # a follow-up turn adding fewer new answers than this ends expansion


def build_task(idea: str | None, ideas: int | None, qtype: str) -> str:
    if idea:
        return (
            f"Составь один вопрос типа `{qtype}` по идее: «{idea}». Верни его в `questions` (один элемент). "
            f"Поле `text` должно начинаться с текста идеи дословно, без перефразирования; "
            f"разрешено только добавить в конце уточнение в круглых скобках."
        )
    return (
        f"Придумай {ideas} разных вопросов типа `{qtype}` на разные темы и для каждого составь список ответов. "
        f"Верни их в `questions` ({ideas} элементов)."
    )


def generate(client: httpx.Client, model: str, key: str, contents: list[dict], system: str, schema: dict | None = None, temperature: float = 0.7) -> str:
    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": contents,
        "generationConfig": {
            "responseMimeType": "application/json",
            "responseSchema": schema or gemini_response_schema(),
            "temperature": temperature,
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


def draft(client: httpx.Client, model: str, key: str, task: str, history: list[dict] | None = None) -> dict:
    """Ask for a draft, validate it, and retry once with the errors spelled out.

    If `history` is given it receives the conversation up to and including the accepted reply,
    so that follow-up turns can continue it.
    """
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
            if history is not None:
                history[:] = contents + [{"role": "model", "parts": [{"text": text}]}]
            return doc
        print(f"attempt {attempt + 1}: draft rejected ({len(errors)} errors): {errors[:3]}", file=sys.stderr)
        contents += [
            {"role": "model", "parts": [{"text": text}]},
            {"role": "user", "parts": [{"text": "Черновик не прошёл проверку. Исправь и верни полный JSON заново. Ошибки:\n" + "\n".join(errors[:20])}]},
        ]
    raise DraftError("draft still invalid after retry: " + "; ".join(errors[:5]))


def norm_key(s: str) -> str:
    """Matching key for deduplication: lowercase, ё->е, no punctuation or spaces."""
    return re.sub(r"[\W_]+", "", unicodedata.normalize("NFC", s).lower().replace("ё", "е"))


def _answer_keys(a: dict) -> list[str]:
    return [k for k in (norm_key(t) for t in [a["text"], *a.get("aliases", [])]) if k]


def merge_answers(existing: list[dict], new: list[dict]) -> list[dict]:
    """New answers that do not collide (canonical text or alias) with `existing` or with each other.

    They keep their level, except `gem` becomes `rare` (the original gem stays the only one);
    no level means `deep`.
    """
    seen = {k for a in existing for k in _answer_keys(a)}
    added = []
    for a in new:
        keys = _answer_keys(a)
        if not keys or any(k in seen for k in keys):
            continue
        seen.update(keys)
        a = dict(a)
        a["level"] = "rare" if a.get("level") == "gem" else a.get("level", "deep")
        added.append(a)
    return added


MAX_NEW_PER_TURN = 80
EXPAND_VERSION = 2  # bump when the expansion algorithm changes; pack.py treats drafts stamped otherwise as stale

VERIFY_SYSTEM = "Ты строгий редактор викторины. Проверяешь, подходят ли ответы к вопросу. Отвечаешь только JSON по схеме."
VERIFY_SCHEMA = {
    "type": "OBJECT",
    "properties": {"invalid": {"type": "ARRAY", "items": {
        "type": "OBJECT",
        "properties": {"index": {"type": "INTEGER"}, "text": {"type": "STRING"}, "reason": {"type": "STRING"}},
        "required": ["index", "text", "reason"],
    }}},
    "required": ["invalid"],
}


def expansion_schema() -> dict:
    """The draft response schema without `minItems` on answers, so the model is allowed to return none."""
    schema = copy.deepcopy(gemini_response_schema())
    schema["properties"]["questions"]["items"]["properties"]["answers"].pop("minItems", None)
    return schema


def expansion_request(texts: list[str], rejected: list[str] = ()) -> str:
    return (
        "Игрок получает очки только за ответы из списка, а неверный ответ в списке засчитает неверную догадку игрока как верную. "
        "Поэтому неверный ответ хуже пропущенного. Добавь новые ответы на тот же вопрос, которых ещё НЕТ в списке ниже "
        "(с учётом другого написания, формы и «е»/«ё»), только если они строго подходят под вопрос и его уточнение в скобках, "
        "действительно существуют и ты в них уверен. Не добавляй: варианты и более длинные официальные названия уже названных ответов "
        "(им место в алиасах существующего ответа, их трогать не нужно); исторические, вымышленные или предполагаемые объекты, "
        "если вопрос их не допускает. Если список уже полон или уверенных новых ответов не осталось, верни пустой список `answers`. "
        f"Не больше {MAX_NEW_PER_TURN} новых ответов за раз. Верни тот же JSON: один вопрос с тем же текстом "
        "и в `answers` только новые ответы, уровни по тем же правилам. Уже названные:\n"
        + "; ".join(texts)
        + ("\nУже отклонены как неподходящие, не предлагай снова:\n" + "; ".join(rejected) if rejected else "")
    )


def verify_request(question_text: str, new_texts: list[str]) -> str:
    return (
        f"Вопрос викторины (с уточнением в скобках, если оно есть): «{question_text}»\n"
        "Ниже предложенные ответы. Укажи в `invalid` те, которые НЕ подходят строго под вопрос и его уточнение: "
        "не та категория, не существуют на самом деле, дубликат или вариант названия другого ответа из списка, "
        "выходят за ограничение вопроса, историческое, вымышленное или предполагаемое, если вопрос это не допускает. "
        "Для каждого дай `index` (номер из списка, с 1), `text` ровно как в списке и короткую `reason`. "
        "Если все подходят, верни пустой список. Ответы:\n"
        + "\n".join(f"{i}. {t}" for i, t in enumerate(new_texts, start=1))
    )


def verify_new_answers(client: httpx.Client, model: str, key: str, question_text: str, new: list[dict]) -> set[int]:
    """Fresh one-turn check (temperature 0) of the new answers; returns the 0-based positions to drop.

    A flagged entry is matched by its 1-based index, else by its text; one that matches nothing is an error
    (the verdict cannot be trusted), so the caller discards the turn.
    """
    request = verify_request(question_text, [a["text"] for a in new])
    text = generate(client, model, key, [{"role": "user", "parts": [{"text": request}]}], VERIFY_SYSTEM, VERIFY_SCHEMA, temperature=0)
    invalid = json.loads(text)["invalid"]
    if not isinstance(invalid, list) or not all(isinstance(i, dict) for i in invalid):
        raise ValueError("invalid must be a list of objects")
    by_text = {}
    for pos, a in enumerate(new):
        for k in _answer_keys(a):
            by_text.setdefault(k, pos)
    drop = set()
    for entry in invalid:
        idx = entry.get("index")
        if isinstance(idx, int) and not isinstance(idx, bool) and 1 <= idx <= len(new):
            drop.add(idx - 1)
        elif isinstance(entry.get("text"), str) and norm_key(entry["text"]) in by_text:
            drop.add(by_text[norm_key(entry["text"])])
        else:
            raise ValueError(f"verify named an answer that is not in the list: {entry!r}"[:200])
    return drop


def expand(client: httpx.Client, model: str, key: str, doc: dict, history: list[dict], rounds: int) -> dict:
    """Run up to `rounds` follow-up turns asking for more answers, each checked by a verify call.

    Never loses the base draft; a turn whose verification fails adds nothing and ends expansion.
    """
    system = PROMPT_PATH.read_text(encoding="utf-8")
    question = doc["questions"][0]
    rejected: list[str] = []
    for n in range(1, rounds + 1):
        # each turn continues the base conversation only: rejected answers are listed, never replayed
        contents = history + [{"role": "user", "parts": [{"text": expansion_request([a["text"] for a in question["answers"]], rejected)}]}]
        try:
            text = generate(client, model, key, contents, system, expansion_schema())
            reply = json.loads(text)
            new = reply["questions"][0]["answers"]
            if not isinstance(new, list) or not all(isinstance(a, dict) and isinstance(a.get("text"), str) for a in new):
                raise ValueError("answers must be a list of objects with text")
            proposed = [{k: v for k, v in a.items() if k != "aliases"} for a in merge_answers(question["answers"], new)][:MAX_NEW_PER_TURN]
        except (DraftError, ValueError, KeyError, IndexError, TypeError) as e:  # JSONDecodeError is a ValueError
            print(f"expansion {n}: failed, keeping {len(question['answers'])} answers: {e}", file=sys.stderr)
            break
        if not proposed:
            print(f"expansion {n}: +0, nothing new, done", file=sys.stderr)
            break
        try:
            bad = verify_new_answers(client, model, key, question["text"], proposed)
        except (DraftError, ValueError, KeyError, IndexError, TypeError) as e:
            print(f"expansion {n}: verify failed, dropping its {len(proposed)} additions and stopping: {e}", file=sys.stderr)
            break
        kept = [a for i, a in enumerate(proposed) if i not in bad]
        rejected += [proposed[i]["text"] for i in sorted(bad)]
        merged = {"version": 1, "questions": [{**question, "answers": question["answers"] + kept}]}
        errors = validate(merged)
        if errors:
            print(f"expansion {n}: failed, keeping {len(question['answers'])} answers: {'; '.join(errors[:3])}", file=sys.stderr)
            break
        question = merged["questions"][0]
        print(f"expansion {n}: +{len(proposed)}, verify dropped {len(proposed) - len(kept)} → +{len(kept)} (total {len(question['answers'])})", file=sys.stderr)
        if len(kept) < MIN_NEW_ANSWERS:
            break
    return {**doc, "questions": [question, *doc["questions"][1:]]}


_CLARIFIER = re.compile(r"\s*(\([^()]*\))\s*$")


def enforce_idea_text(doc: dict, idea: str) -> dict:
    """The question text must start with the idea exactly as given; otherwise it is replaced."""
    for q in doc["questions"]:
        if q["text"].startswith(idea):
            continue
        new = idea
        m = _CLARIFIER.search(q["text"])
        if m and "(" not in idea and ")" not in idea:
            new = f"{idea} {m.group(1)}"
        print(f"warning: question text «{q['text']}» replaced with «{new}»", file=sys.stderr)
        q["text"] = new
    return doc


def draft_idea(client: httpx.Client, model: str, key: str, idea: str, qtype: str, expand_rounds: int = 2) -> dict:
    """Draft one question from an idea: verbatim text, then answer-list expansion."""
    history: list[dict] = []
    doc = draft(client, model, key, build_task(idea, None, qtype), history)
    doc = enforce_idea_text(doc, idea)
    if expand_rounds > 0:
        doc = expand(client, model, key, doc, history, expand_rounds)
    errors = validate(doc)
    if errors:
        raise DraftError("merged draft invalid: " + "; ".join(errors[:5]))
    return doc


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--idea", help="question idea, e.g. «Назовите штат США»")
    g.add_argument("--ideas", type=int, help="ask the model for N question ideas of --type")
    p.add_argument("--type", required=True, choices=TYPES)
    p.add_argument("--out", required=True, help="output JSON path")
    p.add_argument("--expand", type=int, default=2, help=f"follow-up turns asking for more answers, 0..{MAX_EXPAND} (default 2; --idea only)")
    args = p.parse_args(argv)

    model, key = os.environ.get("GEMINI_MODEL"), os.environ.get("GEMINI_API_KEY")
    for name, value in (("GEMINI_MODEL", model), ("GEMINI_API_KEY", key)):
        if not value:
            print(f"error: environment variable {name} is required", file=sys.stderr)
            return 2
    if args.ideas is not None and not 1 <= args.ideas <= 50:
        print("error: --ideas must be between 1 and 50", file=sys.stderr)
        return 2

    if args.idea is not None:
        args.idea = args.idea.strip()
        if not args.idea:
            print("error: --idea must not be empty", file=sys.stderr)
            return 2
    if not 0 <= args.expand <= MAX_EXPAND:
        print(f"error: --expand must be between 0 and {MAX_EXPAND}", file=sys.stderr)
        return 2

    try:
        with httpx.Client() as client:
            if args.idea:
                doc = draft_idea(client, model, key, args.idea, args.type, args.expand)
            else:
                doc = draft(client, model, key, build_task(None, args.ideas, args.type))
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
