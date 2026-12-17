import json
from pathlib import Path

import pytest

from app.normalize import normalize

VECTORS = json.loads(
    (Path(__file__).resolve().parents[2] / "shared" / "normalize-vectors.json").read_text("utf-8")
)


@pytest.mark.parametrize("case", VECTORS, ids=[f"{i}" for i in range(len(VECTORS))])
def test_vectors_match_ts(case):
    assert normalize(case["in"]) == case["out"]
