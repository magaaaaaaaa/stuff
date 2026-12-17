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
