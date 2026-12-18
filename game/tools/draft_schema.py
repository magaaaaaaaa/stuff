"""Validation of draft files and the Gemini response schema derived from the draft JSON Schema.

`validate` mirrors what the editor's import does (game/app/src/server/editor/import.ts): the JSON
Schema first, then the cross-field rules the schema cannot express (at most one gem, a gem needs a note).
"""
from __future__ import annotations

import copy
import json
import math
from pathlib import Path

from jsonschema import Draft7Validator

SCHEMA_PATH = Path(__file__).resolve().parent.parent / "shared" / "draft.schema.json"

# Keywords Gemini's responseSchema (an OpenAPI subset) accepts and that we carry over.
_KEPT = {"properties", "required", "items", "enum", "minItems", "description"}
_TYPES = {"object": "OBJECT", "array": "ARRAY", "string": "STRING", "integer": "INTEGER", "number": "NUMBER", "boolean": "BOOLEAN"}


def load_schema() -> dict:
    return json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))


_validator = Draft7Validator(load_schema())


def validate(doc: object) -> list[str]:
    """Return human-readable errors; an empty list means the file would import cleanly."""
    errors = [
        f"{'/'.join(str(p) for p in e.absolute_path) or '(root)'}: {e.message}"
        for e in sorted(_validator.iter_errors(doc), key=lambda e: list(map(str, e.absolute_path)))
    ]
    if errors:
        return errors
    for n, q in enumerate(doc["questions"], start=1):  # type: ignore[index]
        gems = [a for a in q["answers"] if a.get("level") == "gem"]
        if len(gems) > 1:
            names = ", ".join(f"«{g['text']}»" for g in gems)
            errors.append(f"question {n}: at most one gem allowed, found {len(gems)}: {names}")
        for g in gems:
            if not (g.get("note") or "").strip():
                errors.append(f"question {n}: gem «{g['text']}» needs a note")
    return errors


def _convert(node: dict) -> dict:
    out: dict = {}
    if "const" in node:  # a constant cannot be expressed; keep the type, the caller fixes the value
        out["type"] = _TYPES["integer" if isinstance(node["const"], int) else "string"]
        return out
    t = node.get("type")
    if t is None and "enum" in node:
        t = "string"
    if t is not None:
        out["type"] = _TYPES[t]
    for key in _KEPT & node.keys():
        value = node[key]
        if key == "properties":
            out[key] = {k: _convert(v) for k, v in value.items()}
        elif key == "items":
            out[key] = _convert(value)
        else:
            out[key] = value
    return out


def gemini_response_schema() -> dict:
    """The draft schema as Gemini's `responseSchema`: OpenAPI-style types, no JSON Schema-only keywords."""
    return _convert(copy.deepcopy(load_schema()))


def quality_warnings(doc: dict) -> list[str]:
    """Soft checks on a valid draft: things an editor should look at, never a reason to fail."""
    warnings = []
    for n, q in enumerate(doc["questions"], start=1):
        answers = q["answers"]
        gems = sum(1 for a in answers if a.get("level") == "gem")
        obvious = sum(1 for a in answers if a.get("level") == "obvious")
        unlevelled = sum(1 for a in answers if "level" not in a)
        if gems != 1:
            warnings.append(f"question {n}: expected exactly one gem, found {gems}")
        # Closed lists keep 3-12; an open set (words, everyday things) may call up to ~20% of the list obvious.
        obvious_max = max(12, math.ceil(0.2 * len(answers)))
        if not 3 <= obvious <= obvious_max:
            warnings.append(f"question {n}: {obvious} obvious answers (expected 3-{obvious_max})")
        if unlevelled:
            warnings.append(f"question {n}: {unlevelled} answers have no level (they count as deep)")
    return warnings
