import copy

from draft_schema import gemini_response_schema, validate


def doc(answers):
    return {"version": 1, "questions": [{"text": "Назовите штат США", "type": "filter", "answers": answers}]}


OK = [
    {"text": "Калифорния", "level": "obvious"},
    {"text": "Делавэр", "aliases": ["Дэлавэр"], "level": "rare", "reason": "мало кто помнит"},
    {"text": "Вайоминг", "level": "gem", "note": "Штат, где людей меньше, чем в одном районе Москвы"},
]


def test_valid_doc_has_no_errors():
    assert validate(doc(OK)) == []


def test_rejects_level_clever():
    errors = validate(doc([{"text": "Юта", "level": "clever"}]))
    assert errors and any("clever" in e for e in errors)


def test_rejects_two_gems():
    answers = [
        {"text": "А", "level": "gem", "note": "n"},
        {"text": "Б", "level": "gem", "note": "n"},
    ]
    errors = validate(doc(answers))
    assert len(errors) == 1 and "gem" in errors[0]


def test_rejects_gem_without_note():
    for gem in ({"text": "А", "level": "gem"}, {"text": "А", "level": "gem", "note": "  "}):
        errors = validate(doc([gem]))
        assert len(errors) == 1 and "note" in errors[0]


def test_schema_errors_are_reported_not_raised():
    assert validate({"version": 2, "questions": []})
    assert validate("not a dict")
    bad = doc(OK)
    bad["questions"][0]["extra"] = 1
    assert validate(bad)


def test_gemini_schema_is_openapi_subset():
    g = gemini_response_schema()
    forbidden = {"$schema", "$id", "title", "additionalProperties", "const", "maxLength", "minLength", "maxItems"}

    def walk(node):
        if isinstance(node, dict):
            assert not forbidden & node.keys(), forbidden & node.keys()
            for v in node.values():
                walk(v)
        elif isinstance(node, list):
            for v in node:
                walk(v)

    walk(g)
    assert g["type"] == "OBJECT"
    q = g["properties"]["questions"]
    assert q["type"] == "ARRAY"
    item = q["items"]
    assert item["required"] == ["text", "type", "answers"]
    assert item["properties"]["type"] == {
        "type": "STRING",
        "enum": ["filter", "property", "wordplay", "category", "specialist"],
    }
    ans = item["properties"]["answers"]["items"]
    assert ans["properties"]["level"]["enum"] == ["obvious", "solid", "rare", "deep", "gem"]
    assert ans["properties"]["aliases"]["items"] == {"type": "STRING"}
    assert ans["properties"]["surnameAlone"] == {"type": "BOOLEAN"}
    assert g["properties"]["version"] == {"type": "INTEGER"}


def test_derivation_does_not_mutate_schema():
    a = copy.deepcopy(gemini_response_schema())
    assert gemini_response_schema() == a


def test_quality_warnings():
    from draft_schema import quality_warnings

    good = [{"text": str(i), "level": "obvious"} for i in range(3)] + [{"text": "g", "level": "gem", "note": "n"}]
    assert quality_warnings(doc(good)) == []
    bad = [{"text": "a", "level": "obvious"}, {"text": "b"}]
    w = quality_warnings(doc(bad))
    assert len(w) == 3
    assert any("gem" in x for x in w) and any("obvious" in x for x in w) and any("no level" in x for x in w)
