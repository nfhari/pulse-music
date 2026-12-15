"""Film posters from TMDB (https://www.themoviedb.org).

TMDB's API terms allow showing their images when the app credits TMDB ("This product uses the
TMDB API but is not endorsed or certified by TMDB."). The UI shows that credit. Images are
loaded from TMDB's image CDN and are not copied into this repo.

Set TMDB_API_KEY (a v3 API key or a v4 read access token) to turn this on. Without it, albums
keep their generated gradient covers.
"""
import logging
import threading

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models
from .config import settings
from .db import SessionLocal

log = logging.getLogger(__name__)

API = "https://api.themoviedb.org/3"
IMAGE_BASE = "https://image.tmdb.org/t/p/w500"


def _auth(key: str) -> tuple[dict, dict]:
    # v4 read access tokens are long JWTs and go in a header; v3 keys go in the query string.
    if key.count(".") == 2 and len(key) > 60:
        return {"Authorization": f"Bearer {key}"}, {}
    return {}, {"api_key": key}


def _norm(s: str) -> str:
    return "".join(ch for ch in s.lower() if ch.isalnum())


def find_movie(title: str, year: int | None, key: str, client: httpx.Client | None = None) -> dict | None:
    """Find the Telugu film on TMDB: exact title + year first, then year, then title."""
    headers, params = _auth(key)
    own = client is None
    client = client or httpx.Client(timeout=10)
    try:
        telugu: list[dict] = []
        for query in ({"year": year} if year else {}, {}):
            for page in (1, 2, 3):
                res = client.get(
                    f"{API}/search/movie",
                    params={**params, "query": title, "include_adult": "false", "page": page, **query},
                    headers=headers,
                )
                res.raise_for_status()
                data = res.json()
                telugu += [r for r in data.get("results", []) if r.get("original_language") == "te"]
                if page >= data.get("total_pages", 1):
                    break
            if telugu:
                break

        def year_of(r):
            return int((r.get("release_date") or "0")[:4] or 0)

        for ok in (
            lambda r: _norm(r.get("title", "")) == _norm(title) and year_of(r) == year,
            lambda r: year_of(r) == year,
            lambda r: _norm(r.get("title", "")) == _norm(title),
        ):
            match = [r for r in telugu if ok(r)]
            if match:
                return match[0]
        return telugu[0] if telugu else None
    finally:
        if own:
            client.close()


def find_poster(title: str, year: int | None, key: str, client: httpx.Client | None = None) -> str | None:
    """Return a poster image URL for a Telugu film, or None if TMDB has none."""
    movie = find_movie(title, year, key, client)
    return IMAGE_BASE + movie["poster_path"] if movie and movie.get("poster_path") else None


def fill_posters(db: Session, key: str | None = None, client: httpx.Client | None = None) -> int:
    """Look up posters for albums that don't have one yet. Returns how many were found."""
    key = key if key is not None else settings.tmdb_api_key
    if not key:
        return 0
    found = 0
    for album in db.scalars(select(models.Album).where(models.Album.cover_url.is_(None))).unique():
        try:
            url = find_poster(album.title, album.release_year, key, client)
        except httpx.HTTPStatusError as exc:
            # Log only the status: the request URL contains the API key.
            hint = " (check TMDB_API_KEY)" if exc.response.status_code == 401 else ""
            log.warning("TMDB lookup failed for %s: HTTP %s%s", album.title, exc.response.status_code, hint)
            continue
        except httpx.HTTPError as exc:
            log.warning("TMDB lookup failed for %s: %s", album.title, type(exc).__name__)
            continue
        if url:
            album.cover_url = url
            found += 1
    db.commit()
    return found


def fill_posters_in_background() -> None:
    """Run the lookup off the startup path so a slow network never delays the API."""
    if not settings.tmdb_api_key:
        return

    def run():
        with SessionLocal() as db:
            n = fill_posters(db)
            log.info("TMDB: added %d poster(s)", n)

    threading.Thread(target=run, daemon=True, name="tmdb-posters").start()
