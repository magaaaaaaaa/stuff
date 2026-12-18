from app.forms import expand


def test_single_word_forms():
    assert {"каперсы", "каперсов", "каперсами"} <= set(expand("каперсы"))


def test_phrase_agreement():
    ks = set(expand("Северная Дакота"))
    assert "северной дакоты" in ks and "северная дакоты" not in ks


def test_surname_alone():
    assert "пугачевой" in expand("Алла Пугачёва", surname_alone=True)
    assert "пугачевой" not in expand("Алла Пугачёва")


def test_cap_keeps_original_first():
    out = expand("очень длинное название из многих разных слов", cap=50)
    assert len(out) <= 50
    assert out[0] == "очень длинное название из многих разных слов"


def test_deterministic_sorted_after_original():
    a = expand("Северная Дакота")
    assert a == expand("Северная Дакота")
    assert a[0] == "северная дакота" and a[1:] == sorted(a[1:])


def test_latin_and_digits_kept():
    out = expand("iPhone 15")
    assert out == ["iphone 15"]


def test_includes_original_and_empty():
    assert "москва" in expand("Москва")
    assert expand("   ") == []


def test_name_agreement():
    ks = set(expand("Анна Каренина"))
    assert {"анны карениной", "анну каренину", "анной карениной"} <= ks
    assert "анну каренина" not in ks and "анны каренина" not in ks


def test_fixed_prepositional_tail():
    ks = expand("Ёжик в тумане")
    assert {"ежика в тумане", "ежику в тумане"} <= set(ks)
    assert not any("в туман " in k or k.endswith("в туман") or "туманам" in k for k in ks)


def test_coordinated_nouns_keep_number():
    ks = set(expand("Война и мир"))
    assert {"войну и мир", "войны и мира", "войной и миром"} <= ks
    assert "войнам и мирам" not in ks


def test_person_name_no_plural():
    ks = set(expand("Алла Пугачёва"))
    assert "аллы пугачевой" in ks
    assert "алл пугачевых" not in ks


def test_noun_homonyms_do_not_pull_in_verb_forms():
    # A key that is a common verb form would be an exact (85/100 point) key for a deep or gem answer.
    pila = set(expand("Пила"))
    assert "пила" in pila and "пилой" in pila
    assert not pila & {"пью", "пить", "пей", "пьет", "пьют", "пила бы"}

    pech = set(expand("Печь"))
    assert {"печь", "печи", "печью"} <= pech
    assert not pech & {"пеку", "пекла", "пекущий", "пек"}

    steklo = set(expand("Стекло"))
    assert {"стекло", "стекла", "стеклом"} <= steklo
    assert not any(k.startswith("стеч") or k in ("стек", "стекший") for k in steklo)


def test_surname_alone_expands_only_the_matching_parse():
    ks = set(expand("Мария Пила", surname_alone=True))
    assert "пилой" in ks and "пью" not in ks and "пить" not in ks


def test_other_part_of_speech_parses_are_ignored_for_verbs_too():
    # The top parse of an infinitive stays a verb: its own paradigm is still produced.
    assert "мыл" in set(expand("Мыть"))
