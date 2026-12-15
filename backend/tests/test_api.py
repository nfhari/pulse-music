import os

os.environ["DATABASE_URL"] = "sqlite:///./test.db"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.db import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(engine)
    with TestClient(app) as c:
        yield c
    Base.metadata.drop_all(engine)
    engine.dispose()
    if os.path.exists("test.db"):
        os.remove("test.db")


def _auth(client, email="dj@example.com"):
    r = client.post("/api/auth/register", json={"email": email, "display_name": "DJ", "password": "supersecret"})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_catalog_seeded(client):
    songs = client.get("/api/songs").json()
    assert len(songs) == 16
    albums = client.get("/api/albums").json()
    assert len(albums) == 4
    album = client.get(f"/api/albums/{albums[0]['id']}").json()
    assert album["songs"]


def test_artist_details(client):
    song = client.get("/api/songs").json()[0]
    artist_id = song["album"]["artist"]["id"]
    artist = client.get(f"/api/artists/{artist_id}").json()
    assert artist["name"] == song["album"]["artist"]["name"]
    assert artist["albums"][0]["title"] == song["album"]["title"]
    assert artist["song_count"] == 4
    assert artist["genres"] == ["Synthwave"]
    assert client.get("/api/artists/9999").status_code == 404


def test_search_finds_songs_and_albums(client):
    res = client.get("/api/search", params={"q": "citrus"}).json()
    assert any(a["title"] == "Citrus Riot" for a in res["albums"])
    assert len(res["songs"]) == 5
    res = client.get("/api/search", params={"q": "lemonade"}).json()
    assert res["songs"][0]["title"] == "Lemonade Rebel"


def test_login(client):
    _auth(client, "login@example.com")
    ok = client.post("/api/auth/login", json={"email": "login@example.com", "password": "supersecret"})
    assert ok.status_code == 200
    bad = client.post("/api/auth/login", json={"email": "login@example.com", "password": "nope-nope"})
    assert bad.status_code == 401


def test_playlist_flow(client):
    headers = _auth(client, "pl@example.com")
    assert client.get("/api/playlists").status_code == 401
    pl = client.post("/api/playlists", json={"name": "Morning run"}, headers=headers).json()
    songs = client.get("/api/songs").json()
    for s in songs[:3]:
        client.post(f"/api/playlists/{pl['id']}/songs", json={"song_id": s["id"]}, headers=headers)
    # adding twice is a no-op
    client.post(f"/api/playlists/{pl['id']}/songs", json={"song_id": songs[0]["id"]}, headers=headers)
    got = client.get(f"/api/playlists/{pl['id']}", headers=headers).json()
    assert [s["id"] for s in got["songs"]] == [s["id"] for s in songs[:3]]
    got = client.delete(f"/api/playlists/{pl['id']}/songs/{songs[1]['id']}", headers=headers).json()
    assert len(got["songs"]) == 2
    summary = client.get("/api/playlists", headers=headers).json()
    assert summary[0]["song_count"] == 2


def test_playlists_are_private(client):
    owner = _auth(client, "owner@example.com")
    other = _auth(client, "other@example.com")
    pl = client.post("/api/playlists", json={"name": "Mine"}, headers=owner).json()
    assert client.get(f"/api/playlists/{pl['id']}", headers=other).status_code == 404
    assert client.delete(f"/api/playlists/{pl['id']}", headers=other).status_code == 404
