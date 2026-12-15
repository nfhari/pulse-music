import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload
from starlette.background import BackgroundTask

from .. import models, schemas
from ..config import settings
from ..db import get_db
from ..media import MEDIA_TYPES, local_file

router = APIRouter(prefix="/api", tags=["catalog"])


def in_catalog():
    """Only Telugu albums released in or after the configured year are shown."""
    return (models.Album.language == settings.catalog_language) & (
        models.Album.release_year >= settings.catalog_min_year
    )


def _get_song(db: Session, song_id: int) -> models.Song:
    song = db.scalar(select(models.Song).join(models.Song.album).where(models.Song.id == song_id, in_catalog()))
    if song is None:
        raise HTTPException(404, "Song not found")
    return song


@router.get("/songs", response_model=list[schemas.SongOut])
def list_songs(
    genre: str | None = None,
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    stmt = (
        select(models.Song)
        .join(models.Song.album)
        .where(in_catalog())
        .order_by(models.Album.release_year.desc(), models.Album.title, models.Song.track_number)
        .limit(limit)
        .offset(offset)
    )
    if genre:
        stmt = stmt.where(models.Song.genre.ilike(genre))
    return db.scalars(stmt).unique().all()


@router.get("/songs/{song_id}", response_model=schemas.SongOut)
def get_song(song_id: int, db: Session = Depends(get_db)):
    return _get_song(db, song_id)


_PASS_HEADERS = ("content-type", "content-length", "content-range", "accept-ranges")


@router.get("/songs/{song_id}/stream")
async def stream_song(song_id: int, request: Request, db: Session = Depends(get_db)):
    """Stream the song's audio through the API.

    Serving it from our own origin (with CORS) lets the browser's Web Audio analyser read the
    sound for the player's visualizer. Range requests are passed through so seeking works.
    """
    song = _get_song(db, song_id)
    path = local_file(song.title)
    if path is not None:  # your own copy in backend/media wins over the demo track
        return FileResponse(path, media_type=MEDIA_TYPES[path.suffix.lower()], headers={"Cache-Control": "no-cache"})
    url = song.audio_url
    headers = {"Range": request.headers["range"]} if "range" in request.headers else {}
    client = httpx.AsyncClient(follow_redirects=True, timeout=30)
    upstream = await client.send(client.build_request("GET", url, headers=headers), stream=True)
    if upstream.status_code >= 400:
        await upstream.aclose()
        await client.aclose()
        raise HTTPException(502, "Audio source unavailable")

    async def close():
        await upstream.aclose()
        await client.aclose()

    out = {k: v for k, v in upstream.headers.items() if k.lower() in _PASS_HEADERS}
    out.setdefault("accept-ranges", "bytes")
    # Don't let the browser keep a song's audio for weeks: the mapping can change.
    out["cache-control"] = "no-cache"
    return StreamingResponse(upstream.aiter_raw(), status_code=upstream.status_code, headers=out,
                             background=BackgroundTask(close))


@router.get("/albums", response_model=list[schemas.AlbumBrief])
def list_albums(db: Session = Depends(get_db)):
    stmt = select(models.Album).where(in_catalog()).order_by(models.Album.release_year.desc(), models.Album.title)
    return db.scalars(stmt).unique().all()


@router.get("/albums/{album_id}", response_model=schemas.AlbumOut)
def get_album(album_id: int, db: Session = Depends(get_db)):
    album = db.scalar(
        select(models.Album)
        .where(models.Album.id == album_id, in_catalog())
        .options(selectinload(models.Album.songs))
    )
    if album is None:
        raise HTTPException(404, "Album not found")
    return album


@router.get("/artists/{artist_id}", response_model=schemas.ArtistDetail)
def get_artist(artist_id: int, db: Session = Depends(get_db)):
    artist = db.get(models.Artist, artist_id)
    albums = db.scalars(
        select(models.Album)
        .where(models.Album.artist_id == artist_id, in_catalog())
        .options(selectinload(models.Album.songs))
        .order_by(models.Album.release_year.desc())
    ).unique().all()
    if artist is None or not albums:
        raise HTTPException(404, "Artist not found")
    songs = [s for a in albums for s in a.songs]
    return schemas.ArtistDetail(
        id=artist.id,
        name=artist.name,
        image_url=artist.image_url,
        albums=albums,
        song_count=len(songs),
        genres=sorted({s.genre for s in songs if s.genre}),
    )


@router.get("/search", response_model=schemas.SearchResults)
def search(q: str = Query(..., min_length=1, max_length=100), db: Session = Depends(get_db)):
    pattern = f"%{q.strip()}%"
    year = int(q) if q.strip().isdigit() else None
    song_match = [
        models.Song.title.ilike(pattern),
        models.Album.title.ilike(pattern),
        models.Artist.name.ilike(pattern),
        models.Song.genre.ilike(pattern),
    ]
    album_match = [models.Album.title.ilike(pattern), models.Artist.name.ilike(pattern)]
    if year:  # "1989" finds everything released that year
        song_match.append(models.Album.release_year == year)
        album_match.append(models.Album.release_year == year)
    songs = (
        db.scalars(
            select(models.Song)
            .join(models.Song.album)
            .join(models.Album.artist)
            .where(in_catalog(), or_(*song_match))
            .order_by(models.Album.release_year.desc(), models.Song.track_number)
            .limit(30)
        )
        .unique()
        .all()
    )
    albums = (
        db.scalars(
            select(models.Album)
            .join(models.Album.artist)
            .where(in_catalog(), or_(*album_match))
            .order_by(models.Album.release_year.desc())
            .limit(12)
        )
        .unique()
        .all()
    )
    artists = db.scalars(
        select(models.Artist)
        .join(models.Artist.albums)
        .where(in_catalog(), models.Artist.name.ilike(pattern))
        .distinct()
        .limit(8)
    ).all()
    return schemas.SearchResults(songs=songs, albums=albums, artists=artists)
