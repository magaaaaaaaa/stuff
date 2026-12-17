from collections import defaultdict

from typing import Annotated

from fastapi import FastAPI
from pydantic import BaseModel, Field

from .forms import expand

MAX_ANSWERS = 5000
MAX_TEXT = 200

Text = Annotated[str, Field(max_length=MAX_TEXT)]

app = FastAPI(title="match-key sidecar")


class AnswerIn(BaseModel):
    id: int
    text: Text
    aliases: list[Text] = Field(default_factory=list, max_length=50)
    surnameAlone: bool = False


class KeysRequest(BaseModel):
    answers: list[AnswerIn] = Field(max_length=MAX_ANSWERS)


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.post("/keys")
def keys(req: KeysRequest) -> dict:
    owners: dict[str, set[int]] = defaultdict(set)
    out: dict[str, list[str]] = {}
    for a in req.answers:
        seen: dict[str, None] = {}
        for t in [a.text, *a.aliases]:
            for k in expand(t, surname_alone=a.surnameAlone):
                seen.setdefault(k)
        out[str(a.id)] = list(seen)
        for k in seen:
            owners[k].add(a.id)
    collisions = [
        {"key": k, "ids": sorted(ids)}
        for k, ids in sorted(owners.items())
        if len(ids) > 1
    ]
    return {"keys": out, "collisions": collisions}
