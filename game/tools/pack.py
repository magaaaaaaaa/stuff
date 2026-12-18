"""Draft a whole pack of questions from a TSV of ideas, in parallel and resumable.

    GEMINI_MODEL=... GEMINI_API_KEY=... python pack.py ideas.tsv out/ [--jobs 4] [--expand 2]
    python pack.py ideas.tsv out/ --merge-only   # no API calls: validate and merge drafts written by hand or by another drafter

IDEAS_TSV has lines `type<TAB>idea[<TAB>expand]` (an optional 0..5 overrides --expand for that idea; blank lines and lines starting with # are skipped). Each idea is drafted into
OUT_DIR/drafts/NNN.json (NNN = 1-based index among the ideas; existing files are skipped), then all of them are
merged in order into OUT_DIR/pack.json. Exit code 1 if any idea failed.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx

import draft
from draft_schema import quality_warnings, validate


def read_ideas(path: Path) -> list[tuple[str, str, int | None]]:
    ideas = []
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        qtype, sep, rest = line.partition("\t")
        idea, sep2, col = rest.partition("\t")
        qtype, idea, col = qtype.strip(), idea.strip(), col.strip()
        if not sep or not idea or qtype not in draft.TYPES:
            raise ValueError(f"{path}:{n}: expected `type<TAB>idea[<TAB>expand]` with type one of {', '.join(draft.TYPES)}")
        expand = None
        if sep2:
            if not col.isdigit() or not 0 <= int(col) <= draft.MAX_EXPAND:
                raise ValueError(f"{path}:{n}: the third column must be an expand count 0..{draft.MAX_EXPAND}, got «{col}»")
            expand = int(col)
        ideas.append((qtype, idea, expand))
    return ideas


RETRY_DELAY = 3.0


def load_existing(path: Path, qtype: str, idea: str, expand: int | None = None) -> dict | None:
    """A previous draft for exactly this idea, or None (missing, unreadable, invalid or from another idea)."""
    try:
        doc = json.loads(path.read_text(encoding="utf-8"))
        if doc.get("idea") != idea or doc.get("ideaType") != qtype or doc.get("expand") != expand or doc.get("expandVer") != draft.EXPAND_VERSION:
            return None
        body = {k: v for k, v in doc.items() if k not in ("idea", "ideaType", "expand", "expandVer")}
        return body if not validate(body) else None
    except (OSError, ValueError, AttributeError):
        return None


def draft_one(model: str, key: str, qtype: str, idea: str, expand: int) -> dict:
    """One idea, with one retry on failure."""
    last: Exception | None = None
    for attempt in (1, 2):
        try:
            with httpx.Client() as client:
                return draft.draft_idea(client, model, key, idea, qtype, expand)
        except Exception as e:  # a bad idea must not stop the pack
            last = e
            print(f"«{idea}»: attempt {attempt} failed: {e}", file=sys.stderr)
            if attempt == 1:
                time.sleep(RETRY_DELAY)
    raise last  # type: ignore[misc]


def counts(doc: dict) -> dict:
    c: dict = {}
    for a in doc["questions"][0]["answers"]:
        c[a.get("level", "deep")] = c.get(a.get("level", "deep"), 0) + 1
    return c


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("ideas_tsv")
    p.add_argument("out_dir")
    p.add_argument("--jobs", type=int, default=4)
    p.add_argument("--expand", type=int, default=2, help=f"0..{draft.MAX_EXPAND}, as in draft.py")
    p.add_argument("--merge-only", action="store_true", help="draft nothing; ideas without a valid draft file are reported as failed")
    args = p.parse_args(argv)

    model, key = os.environ.get("GEMINI_MODEL"), os.environ.get("GEMINI_API_KEY")
    for name, value in (("GEMINI_MODEL", model), ("GEMINI_API_KEY", key)):
        if not value and not args.merge_only:
            print(f"error: environment variable {name} is required", file=sys.stderr)
            return 2
    if args.jobs < 1 or not 0 <= args.expand <= draft.MAX_EXPAND:
        print(f"error: --jobs must be >= 1 and --expand between 0 and {draft.MAX_EXPAND}", file=sys.stderr)
        return 2
    try:
        ideas = read_ideas(Path(args.ideas_tsv))
    except (OSError, ValueError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    if not ideas:
        print("error: no ideas in the file", file=sys.stderr)
        return 2

    out = Path(args.out_dir)
    drafts = out / "drafts"
    drafts.mkdir(parents=True, exist_ok=True)
    files = [drafts / f"{i:03d}.json" for i in range(1, len(ideas) + 1)]

    def work(i: int) -> str | None:
        qtype, idea, override = ideas[i]
        if load_existing(files[i], qtype, idea, override) is not None:
            return None
        if args.merge_only:
            return "missing, stale or invalid draft file" if files[i].exists() else "no draft file"
        if files[i].exists():
            print(f"{files[i].name}: stale or unreadable, redrafting", file=sys.stderr)
        try:
            doc = draft_one(model, key, qtype, idea, args.expand if override is None else override)
        except Exception as e:
            return str(e)
        tmp = files[i].with_suffix(".tmp")
        doc = {**doc, "idea": idea, "ideaType": qtype, "expandVer": draft.EXPAND_VERSION}  # stripped again when the pack is merged
        if override is not None:
            doc["expand"] = override
        tmp.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        tmp.replace(files[i])
        return None

    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        errors = list(pool.map(work, range(len(ideas))))

    questions, failed = [], []
    print(f"{'#':>3}  {'answers':>7}  levels / warnings")
    for i, (qtype, idea, override) in enumerate(ideas):
        doc = load_existing(files[i], qtype, idea, override)
        if doc is None:
            failed.append((i + 1, idea, errors[i] or "no valid draft file"))
            continue
        questions.extend(doc["questions"])
        warns = quality_warnings(doc)
        print(f"{i + 1:>3}  {len(doc['questions'][0]['answers']):>7}  {counts(doc)}" + (f"  warnings: {'; '.join(warns)}" if warns else ""))

    pack = {"version": 1, "questions": questions}
    if questions:
        bad = validate(pack)
        if bad:
            print(f"error: merged pack is invalid: {bad[:5]}", file=sys.stderr)
            return 1
        (out / "pack.json").write_text(json.dumps(pack, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"wrote {out / 'pack.json'}: {len(questions)} questions")
    if failed:
        print(f"FAILED {len(failed)} of {len(ideas)}:")
        for n, idea, err in failed:
            print(f"  {n:>3}  «{idea}»: {err}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
