"""Russian word-form expansion into normalised match keys (pymorphy3)."""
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
    """Normalised forms of every parse's lexeme (the token itself included)."""
    forms = {token}
    for parse in _MORPH.parse(token):
        for f in parse.lexeme:
            forms.add(normalize(f.word))
    return frozenset(forms)


@lru_cache(maxsize=50_000)
def _inflect(token: str, case: str, number: str) -> str:
    """Token in the given case/number, or the token unchanged if it cannot be inflected."""
    for parse in _MORPH.parse(token):
        inflected = parse.inflect({case, number})
        if inflected is not None:
            return normalize(inflected.word)
    return token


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
        for case in _CASES:
            for number in _NUMBERS:
                forms.add(" ".join(
                    t if _LATIN_OR_DIGIT.search(t) else _inflect(t, case, number)
                    for t in tokens
                ))
        last = tokens[-1]
        if surname_alone and not _LATIN_OR_DIGIT.search(last):
            forms |= _lexeme_forms(last)

    forms.discard(base)
    return [base, *sorted(forms)][:cap]
