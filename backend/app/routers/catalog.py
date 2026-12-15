from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas
from ..db import get_db

router = APIRouter(prefix="/api", tags=["catalog"])


@router.get("/songs", response_model=list[schemas.SongOut])
def list_songs(
    genre: str | None = None,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    stmt = select(models.Song).order_by(models.Song.id).limit(limit).offset(offset)
    if genre:
        stmt = stmt.where(models.Song.genre.ilike(genre))
    return db.scalars(stmt).unique().all()


@router.get("/songs/{song_id}", response_model=schemas.SongOut)
def get_song(song_id: int, db: Session = Depends(get_db)):
    song = db.get(models.Song, song_id)
    if song is None:
        raise HTTPException(404, "Song not found")
    return song


@router.get("/albums", response_model=list[schemas.AlbumBrief])
def list_albums(db: Session = Depends(get_db)):
    return db.scalars(select(models.Album).order_by(models.Album.title)).unique().all()


@router.get("/albums/{album_id}", response_model=schemas.AlbumOut)
def get_album(album_id: int, db: Session = Depends(get_db)):
    album = db.scalar(
        select(models.Album).where(models.Album.id == album_id).options(selectinload(models.Album.songs))
    )
    if album is None:
        raise HTTPException(404, "Album not found")
    return album


@router.get("/artists/{artist_id}", response_model=schemas.ArtistDetail)
def get_artist(artist_id: int, db: Session = Depends(get_db)):
    artist = db.scalar(
        select(models.Artist)
        .where(models.Artist.id == artist_id)
        .options(selectinload(models.Artist.albums).selectinload(models.Album.songs))
    )
    if artist is None:
        raise HTTPException(404, "Artist not found")
    songs = [s for a in artist.albums for s in a.songs]
    return schemas.ArtistDetail(
        id=artist.id,
        name=artist.name,
        image_url=artist.image_url,
        albums=sorted(artist.albums, key=lambda a: -(a.release_year or 0)),
        song_count=len(songs),
        genres=sorted({s.genre for s in songs if s.genre}),
    )


@router.get("/search",response_model=schemas.SearchResults)
def search(q: str = Query(..., min_length=1, max_length=100), db: Session = Depends(get_db)):
    pattern = f"%{q.strip()}%"
    songs = (
        db.scalars(
            select(models.Song)
            .join(models.Song.album)
            .join(models.Album.artist)
            .where(
                or_(
                    models.Song.title.ilike(pattern),
                    models.Album.title.ilike(pattern),
                    models.Artist.name.ilike(pattern),
                    models.Song.genre.ilike(pattern),
                )
            )
            .limit(25)
        )
        .unique()
        .all()
    )
    albums = (
        db.scalars(
            select(models.Album)
            .join(models.Album.artist)
            .where(or_(models.Album.title.ilike(pattern), models.Artist.name.ilike(pattern)))
            .limit(12)
        )
        .unique()
        .all()
    )
    artists = db.scalars(select(models.Artist).where(models.Artist.name.ilike(pattern)).limit(8)).all()
    return schemas.SearchResults(songs=songs, albums=albums, artists=artists)
