"""Acceptance example 8 of specs/docker/spec.md, and serving the built frontend."""
from fastapi.testclient import TestClient

from app.main import create_app


def test_8_without_dist_behaves_as_before(tmp_path):
    client = TestClient(create_app(tmp_path / "missing"))
    assert client.get("/").status_code == 404
    assert len(client.get("/api/cards").json()) == 54
    assert client.get(client.get("/api/cards").json()[0]["img"]).status_code == 200
    assert client.post("/api/games").status_code == 200


def test_8_with_dist_serves_frontend_and_keeps_api(tmp_path):
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<title>Cego</title>")
    (tmp_path / "assets/app.js").write_text("1")
    client = TestClient(create_app(tmp_path))
    assert "Cego" in client.get("/").text
    assert client.get("/assets/app.js").status_code == 200
    assert len(client.get("/api/cards").json()) == 54
    for path in ("/api/games/unbekannt", "/api/gibt-es-nicht", "/gibt-es-nicht"):
        response = client.get(path)
        assert response.status_code == 404
        assert "detail" in response.json()
