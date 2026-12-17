import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def client():
    return TestClient(app)


def test_health(client):
    assert client.get("/health").json() == {"ok": True}


def test_api_collisions(client):
    r = client.post("/keys", json={"answers": [
        {"id": 1, "text": "Вашингтон", "aliases": [], "surnameAlone": False},
        {"id": 2, "text": "Вашингтон", "aliases": [], "surnameAlone": False},
        {"id": 3, "text": "Каперсы", "aliases": ["Каперс"], "surnameAlone": False},
    ]}).json()
    assert {"key": "вашингтон", "ids": [1, 2]} in r["collisions"]
    assert set(r["keys"]) == {"1", "2", "3"}
    assert {"каперсы", "каперс", "каперсов"} <= set(r["keys"]["3"])


def test_no_collision_within_one_answer(client):
    r = client.post("/keys", json={"answers": [
        {"id": 5, "text": "Каперсы", "aliases": ["Каперс"]},
    ]}).json()
    assert r["collisions"] == []


def test_collision_via_alias(client):
    r = client.post("/keys", json={"answers": [
        {"id": 10, "text": "Нью-Йорк", "aliases": ["Большое яблоко"]},
        {"id": 2, "text": "Яблоко", "aliases": ["Большое яблоко"]},
    ]}).json()
    assert {"key": "большое яблоко", "ids": [2, 10]} in r["collisions"]


def test_limits_422(client):
    assert client.post("/keys", json={"answers": [
        {"id": 1, "text": "а" * 201}]}).status_code == 422
    assert client.post("/keys", json={"answers": [
        {"id": 1, "text": "а", "aliases": ["б" * 201]}]}).status_code == 422
    assert client.post("/keys", json={"answers": [
        {"id": i, "text": "а"} for i in range(5001)]}).status_code == 422
    assert client.post("/keys", json={"nope": 1}).status_code == 422
