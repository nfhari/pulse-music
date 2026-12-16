import os

os.environ["DATABASE_URL"] = "sqlite:///./test.db"
os.environ["SEED_ALBUMS"] = "all"  # tests exercise the full catalog
os.environ["TMDB_API_KEY"] = ""  # never call TMDB from tests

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


def test_catalog_is_telugu_from_1990(client):
    songs = client.get("/api/songs", params={"limit": 200}).json()
    assert len(songs) == 173
    assert all(s["album"]["language"] == "Telugu" for s in songs)
    assert min(s["album"]["release_year"] for s in songs) >= 1990
    albums = client.get("/api/albums").json()
    assert len(albums) == 100
    assert albums[0]["release_year"] == 2024  # newest first
    album = client.get(f"/api/albums/{albums[0]['id']}").json()
    assert album["songs"]


def test_older_or_other_language_albums_are_hidden(client):
    from app import models
    from app.db import SessionLocal

    with SessionLocal() as db:
        artist = models.Artist(name="Old Composer")
        old = models.Album(title="Old Film", artist=artist, release_year=1980, language="Telugu")
        hindi = models.Album(title="Hindi Film", artist=artist, release_year=2010, language="Hindi")
        db.add_all([old, hindi])
        db.flush()
        db.add_all([
            models.Song(title="Old Song", album=old, audio_url="x"),
            models.Song(title="Hindi Song", album=hindi, audio_url="x"),
        ])
        db.commit()
        old_id, artist_id = old.id, artist.id
    titles = {s["title"] for s in client.get("/api/songs").json()}
    assert "Old Song" not in titles and "Hindi Song" not in titles
    assert client.get(f"/api/albums/{old_id}").status_code == 404
    assert client.get(f"/api/artists/{artist_id}").status_code == 404
    assert client.get("/api/search", params={"q": "Old"}).json()["songs"] == []


def test_artist_details(client):
    albums = client.get("/api/albums").json()
    keeravani = next(a["artist"] for a in albums if a["artist"]["name"] == "M. M. Keeravani")
    artist = client.get(f"/api/artists/{keeravani['id']}").json()
    assert [a["title"] for a in artist["albums"]][0] == "RRR"
    assert len(artist["albums"]) == 12
    assert "Epic" in artist["genres"]
    assert client.get("/api/artists/9999").status_code == 404


def test_search_finds_songs_albums_and_years(client):
    res = client.get("/api/search", params={"q": "rangasthalam"}).json()
    assert res["albums"][0]["title"] == "Rangasthalam"
    assert len(res["songs"]) == 3
    res = client.get("/api/search", params={"q": "naatu"}).json()
    assert res["songs"][0]["title"] == "Naatu Naatu"
    res = client.get("/api/search", params={"q": "rahman"}).json()
    assert {a["title"] for a in res["albums"]} == {"Ye Maaya Chesave"}
    res = client.get("/api/search", params={"q": "1991"}).json()
    assert {a["title"] for a in res["albums"]} == {"Aditya 369", "Kshana Kshanam", "Gang Leader"}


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


def test_default_seed_is_first_batch(monkeypatch):
    from app import seed as seed_module

    monkeypatch.setattr(seed_module.settings, "seed_albums", "10")
    films = seed_module.wanted_catalog()
    assert len(films) == 10 and films[0][0] == "Jagadeka Veerudu Athiloka Sundari"


def test_growing_the_batch_keeps_existing_albums(client, monkeypatch):
    from app import models
    from app import seed as seed_module
    from app.db import SessionLocal

    with SessionLocal() as db:
        monkeypatch.setattr(seed_module.settings, "seed_albums", "10")
        seed_module.seed(db)
        assert db.query(models.Album).count() == 10
        first_id = db.query(models.Album).filter_by(title="Aditya 369").one().id
        monkeypatch.setattr(seed_module.settings, "seed_albums", "20")
        seed_module.seed(db)
        assert db.query(models.Album).count() == 20
        assert db.query(models.Album).filter_by(title="Aditya 369").one().id == first_id
        monkeypatch.setattr(seed_module.settings, "seed_albums", "all")
        seed_module.seed(db)
        assert db.query(models.Album).count() == 100


def test_poster_lookup_prefers_telugu_film():
    import httpx

    from app.posters import IMAGE_BASE, find_poster

    seen = {}

    def handler(request):
        seen.update(dict(request.url.params))
        return httpx.Response(200, json={"results": [
            {"title": "Geethanjali", "original_language": "ml", "poster_path": "/malayalam.jpg"},
            {"title": "Geethanjali", "original_language": "te", "poster_path": "/telugu.jpg"},
        ]})

    client = httpx.Client(transport=httpx.MockTransport(handler))
    assert find_poster("Geethanjali", 1989, "abc123", client) == IMAGE_BASE + "/telugu.jpg"
    assert seen["year"] == "1989" and seen["api_key"] == "abc123"


def test_fill_posters_sets_cover_url(client):
    import httpx

    from app import models
    from app.db import SessionLocal
    from app.posters import fill_posters

    def handler(request):
        return httpx.Response(200, json={"results": [{"original_language": "te", "poster_path": "/p.jpg"}]})

    with SessionLocal() as db:
        n = fill_posters(db, key="k", client=httpx.Client(transport=httpx.MockTransport(handler)))
        assert n == db.query(models.Album).count()
    album = client.get("/api/albums").json()[0]
    assert album["cover_url"].endswith("/p.jpg")


def test_no_key_means_no_lookup():
    from app.db import SessionLocal
    from app.posters import fill_posters

    with SessionLocal() as db:
        assert fill_posters(db, key="") == 0


def test_own_audio_file_replaces_demo(client, tmp_path, monkeypatch):
    from app import media

    monkeypatch.setattr(media.settings, "media_dir", str(tmp_path))
    song = next(s for s in client.get("/api/songs", params={"limit": 200}).json() if s["title"] == "Naatu Naatu")
    assert song["has_own_audio"] is False
    (tmp_path / "naatu-naatu.mp3").write_bytes(b"ID3" + b"\0" * 2000)
    song = client.get(f"/api/songs/{song['id']}").json()
    assert song["has_own_audio"] is True
    r = client.get(f"/api/songs/{song['id']}/stream", headers={"Range": "bytes=0-99"})
    assert r.status_code == 206 and len(r.content) == 100
    assert r.headers["content-type"] == "audio/mpeg"


def test_top_25_this_week(client):
    from datetime import datetime, timedelta, timezone

    from app import models
    from app.db import SessionLocal

    songs = client.get("/api/songs", params={"limit": 200}).json()
    a, b, c = songs[0]["id"], songs[1]["id"], songs[2]["id"]
    for _ in range(3):
        assert client.post(f"/api/songs/{b}/play").status_code == 204
    client.post(f"/api/songs/{a}/play")
    # an old play outside the 7-day window doesn't count
    with SessionLocal() as db:
        for _ in range(5):
            db.add(models.PlayEvent(song_id=c, played_at=datetime.now(timezone.utc) - timedelta(days=8)))
        db.commit()
    top = client.get("/api/charts/top").json()
    assert [(e["rank"], e["song"]["id"], e["plays"]) for e in top[:2]] == [(1, b, 3), (2, a, 1)]
    assert c not in [e["song"]["id"] for e in top]
    assert client.post("/api/songs/99999/play").status_code == 404


def test_recently_added_25(client):
    recent = client.get("/api/charts/recent").json()
    assert len(recent) == 25
    # same add time for the seeded catalog, so newest ids come first
    ids = [e["song"]["id"] for e in recent]
    assert ids == sorted(ids, reverse=True)


def test_rate_songs_and_top_rated_20(client):
    a, b, c = (x["id"] for x in client.get("/api/songs?limit=3").json())
    alice, bob = _auth(client, "rate-a@example.com"), _auth(client, "rate-b@example.com")

    assert client.put(f"/api/songs/{a}/rating", json={"stars": 4}).status_code == 401  # must sign in
    assert client.put(f"/api/songs/{a}/rating", json={"stars": 6}, headers=alice).status_code == 422
    assert client.put(f"/api/songs/999999/rating", json={"stars": 3}, headers=alice).status_code == 404

    client.put(f"/api/songs/{a}/rating", json={"stars": 5}, headers=alice)
    client.put(f"/api/songs/{a}/rating", json={"stars": 4}, headers=bob)
    client.put(f"/api/songs/{b}/rating", json={"stars": 5}, headers=alice)
    client.put(f"/api/songs/{c}/rating", json={"stars": 1}, headers=alice)
    r = client.put(f"/api/songs/{c}/rating", json={"stars": 3}, headers=alice)  # re-rating replaces
    assert r.json() == {"song_id": c, "average": 3.0, "count": 1, "mine": 3}

    summary = client.get(f"/api/songs/{a}/rating", headers=bob).json()
    assert summary == {"song_id": a, "average": 4.5, "count": 2, "mine": 4}
    assert client.get(f"/api/songs/{a}/rating").json()["mine"] is None

    top = client.get("/api/charts/top-rated").json()
    assert [(e["rank"], e["song"]["id"], e["average"], e["count"]) for e in top[:3]] == [
        (1, b, 5.0, 1), (2, a, 4.5, 2), (3, c, 3.0, 1)
    ]
    assert len(top) <= 20

    assert client.delete(f"/api/songs/{b}/rating", headers=alice).status_code == 204
    assert b not in [e["song"]["id"] for e in client.get("/api/charts/top-rated").json()]


def test_playlist_cards_have_album_covers(client):
    h = _auth(client, "covers@example.com")
    pl = client.post("/api/playlists", json={"name": "Road trip"}, headers=h).json()
    albums = client.get("/api/albums").json()[:5]
    for al in albums:
        song = client.get(f"/api/albums/{al['id']}").json()["songs"][0]
        client.post(f"/api/playlists/{pl['id']}/songs", json={"song_id": song["id"]}, headers=h)
    card = next(p for p in client.get("/api/playlists", headers=h).json() if p["id"] == pl["id"])
    assert card["song_count"] == 5
    assert [c["id"] for c in card["covers"]] == [al["id"] for al in albums[:4]]
