"""Russian word-form expansion into normalised match keys (pymorphy3)."""
import itertools
import re
from functools import lru_cache

import pymorphy3

from .normalize import normalize

_MORPH = pymorphy3.MorphAnalyzer()  # one per process
_CASES = ("nomn", "gent", "datv", "accs", "ablt", "loct")
_NUMBERS = ("sing", "plur")
_LATIN_OR_DIGIT = re.compile(r"[A-Za-z0-9]")


@lru_cache(maxsize=50_000)
def _lexeme_forms(token: str) -> frozenset[str]:
    """Normalised forms of the token's own lexeme (the token itself included).

    Only parses of the same part of speech and the same normal form as the top parse count. Otherwise a
    homonym of another word class would add its whole paradigm: «Пила» (saw) giving «пью/пить», «Печь» giving
    «пеку», «Стекло» giving «стечь». A key that is a common verb form is an exact key for a deep or gem answer.
    """
    forms = {token}
    parses = _MORPH.parse(token)
    top = parses[0]
    for parse in parses:
        if parse.tag.POS != top.tag.POS or parse.normal_form != top.normal_form:
            continue
        for f in parse.lexeme:
            forms.add(normalize(f.word))
    return frozenset(forms)


_NAME_GRAMMEMES = ("Name", "Surn", "Patr")
_MAX_CANDIDATES = 4
_MAX_COMBINATIONS = 500


def _candidates(token: str) -> list:
    parses = _MORPH.parse(token)
    keep = [p for p in parses if p.score >= 0.05][:_MAX_CANDIDATES]
    return keep or parses[:1]


def _is_name(parse) -> bool:
    return any(g in parse.tag for g in _NAME_GRAMMEMES)


def _combo_score(combo) -> float:
    score = sum(p.score for p in combo)
    score += 0.3 * sum(1 for p in combo if p.tag.case == "nomn")
    score += 0.3 * sum(1 for p in combo if _is_name(p))
    genders = {
        p.tag.gender for p in combo
        if p.tag.POS in ("NOUN", "ADJF", "PRTF") and p.tag.number == "sing" and p.tag.gender
    }
    if len(genders) == 1:
        score += 1.0  # gender coherence across the group
    return score


def _choose_parses(tokens: list[str]) -> list:
    """One coherent parse per token (None for fixed Latin/digit tokens)."""
    idx = [i for i, t in enumerate(tokens) if not _LATIN_OR_DIGIT.search(t)]
    cands = [_candidates(tokens[i]) for i in idx]
    total = 1
    for c in cands:
        total *= len(c)
    chosen = [None] * len(tokens)
    if not idx:
        return chosen
    if total > _MAX_COMBINATIONS:
        best = tuple(c[0] for c in cands)
    else:
        best = max(itertools.product(*cands), key=_combo_score)
    for i, p in zip(idx, best):
        chosen[i] = p
    return chosen


def _top_pos(token: str):
    p = _MORPH.parse(token)[0]
    return p.tag.POS if p.score >= 0.5 else None


def _inflect_phrase(tokens: list[str]) -> set[str]:
    """Agreement-aware case/number variants of a multi-word phrase."""
    # tokens from the first preposition onward stay fixed
    cut = next((i for i, t in enumerate(tokens) if _top_pos(t) == "PREP"), len(tokens))
    head, tail = tokens[:cut], tokens[cut:]
    if not head:
        return set()
    # split the leading group on conjunctions (conjunctions stay in place)
    groups: list[list[str]] = [[]]
    for t in head:
        if _top_pos(t) == "CONJ":
            groups.append([t])
            groups.append([])
        else:
            groups[-1].append(t)
    conjuncts = [g for g in groups if g and _top_pos(g[0]) != "CONJ"]
    coordinated = len(conjuncts) > 1
    chosen = [_choose_parses(g) if g and _top_pos(g[0]) != "CONJ" else [None] * len(g)
              for g in groups]

    has_name = any(p is not None and _is_name(p) for g in chosen for p in g)
    numbers: tuple[str | None, ...]
    if coordinated:
        numbers = (None,)  # each conjunct keeps its own number
    elif has_name:
        numbers = ("sing",)
    else:
        numbers = _NUMBERS

    def render(parse, token, case, number):
        if parse is None:
            return token
        grammemes = {case, number or parse.tag.number or "sing"}
        inflected = parse.inflect(grammemes)
        return normalize(inflected.word) if inflected is not None else token

    out = set()
    for case in _CASES:
        for number in numbers:
            parts = []
            for g, ps in zip(groups, chosen):
                parts.extend(render(p, t, case, number) for t, p in zip(g, ps))
            out.add(" ".join(parts + tail))
    return out


def expand(text: str, surname_alone: bool = False, cap: int = 200) -> list[str]:
    base = normalize(text)
    if not base:
        return []
    tokens = base.split(" ")
    forms: set[str] = {base}

    if len(tokens) == 1:
        if not _LATIN_OR_DIGIT.search(base):
            forms |= _lexeme_forms(base)
    else:
        forms |= _inflect_phrase(tokens)
        last = tokens[-1]
        if surname_alone and not _LATIN_OR_DIGIT.search(last):
            forms |= _lexeme_forms(last)

    forms.discard(base)
    return [base, *sorted(forms)][:cap]
