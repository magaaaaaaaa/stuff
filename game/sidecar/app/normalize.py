"""Guess normalisation. MUST stay equivalent to game/app/src/lib/match/normalize.ts;
both are tested against game/shared/normalize-vectors.json.

WHITESPACE is the explicit set from the TS header, NOT str.split() / re \\s.
"""
import re
import unicodedata

_DELETED = frozenset("«»\"'„“”‚‘’`.,!?:;()[]{}…")
_TO_SPACE = frozenset("-‐‑‒–—_/")

_WS_CLASS = (
    "\u0009-\u000D\u0020\u0085\u00A0\u1680\u2000-\u200A"
    "\u2028\u2029\u202F\u205F\u3000\uFEFF"
)
_WS_RUN = re.compile(f"[{_WS_CLASS}]+")
_ZERO_WIDTH = "\u200b"


def normalize(s: str) -> str:
    s = unicodedata.normalize("NFC", s).lower().replace("ё", "е")
    out = []
    for ch in s:
        if ch in _DELETED:
            continue
        out.append(" " if ch in _TO_SPACE else ch)
    t = "".join(out).replace(_ZERO_WIDTH, "")
    t = _WS_RUN.sub(" ", t)
    # strip only a single leading/trailing space (runs are already collapsed)
    if t.startswith(" "):
        t = t[1:]
    if t.endswith(" "):
        t = t[:-1]
    return t
