"""Seed the catalog: top 100 Telugu film albums from 1990 onwards (see catalog_data.py).

Song titles, films (albums), composers and release years are real and were checked against
TMDB. The audio is a placeholder: film soundtracks are copyrighted, so every song plays one of
SoundHelix's royalty-free demo tracks unless you put your own copy in backend/media.

SEED_ALBUMS controls how much of the list is loaded:
    10, 20, ...   the first N albums of the list (albums are added in batches of 10)
    all           all 100
    Film A, B     just these films

Changing it adds the new albums and removes ones no longer wanted. Albums that stay keep
their ids, so playlists and posters survive.

Run with:  python -m app.seed
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models
from .catalog_data import ALBUMS
from .config import settings
from .db import Base, SessionLocal, engine

DEMO_AUDIO = "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-{n}.mp3"
PALETTE = ["#ff3cac", "#784ba0", "#2b86c5", "#ffb800", "#00c2a8", "#ff6b3d", "#7950f2",
           "#22b8cf", "#e03131", "#20c997", "#f783ac", "#fab005"]


def wanted_catalog():
    choice = settings.seed_albums.strip()
    if choice.lower() == "all":
        return ALBUMS
    if choice.isdigit():
        return ALBUMS[: int(choice)]
    names = {n.strip().lower() for n in choice.split(",") if n.strip()}
    return [a for a in ALBUMS if a[0].lower() in names]


def _key(title: str, year: int | None) -> tuple[str, int | None]:
    return title.lower(), year


def seed(db: Session) -> int:
    """Bring the database in line with SEED_ALBUMS. Returns the number of songs added."""
    wanted = {_key(a[0], a[2]): (i, a) for i, a in enumerate(wanted_catalog())}
    existing = {_key(a.title, a.release_year): a for a in db.scalars(select(models.Album)).unique()}

    for key, album in existing.items():
        if key not in wanted:
            for song in list(album.songs):
                db.query(models.PlaylistSong).filter_by(song_id=song.id).delete()
                db.query(models.PlayEvent).filter_by(song_id=song.id).delete()
                db.query(models.Rating).filter_by(song_id=song.id).delete()
                db.delete(song)
            db.delete(album)
    db.flush()

    artists = {a.name: a for a in db.scalars(select(models.Artist))}
    added = 0
    for key, (i, (film, composer, year, genre, titles)) in sorted(wanted.items(), key=lambda kv: kv[1][0]):
        if key in existing:
            continue
        artist = artists.get(composer)
        if artist is None:
            artist = artists[composer] = models.Artist(name=composer)
        album = models.Album(title=film, artist=artist, release_year=year,
                             color=PALETTE[i % len(PALETTE)], language="Telugu")
        db.add(album)
        for track, title in enumerate(titles, start=1):
            db.add(models.Song(
                title=title,
                album=album,
                track_number=track,
                duration_seconds=0,  # real length comes from the audio when it loads
                audio_url=DEMO_AUDIO.format(n=((i * 3 + track - 1) % 16) + 1),
                genre=genre,
            ))
            added += 1

    # Composers with no albums left
    db.flush()
    for artist in db.scalars(select(models.Artist)):
        if not artist.albums:
            db.delete(artist)
    db.commit()
    return added


if __name__ == "__main__":
    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        print(f"Added {seed(session)} songs")
