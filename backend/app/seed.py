"""Seed the catalog with demo data.

Audio comes from SoundHelix's royalty-free example tracks, so the player works out of the box.
Run with:  python -m app.seed
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models
from .db import Base, SessionLocal, engine

_AUDIO = "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-{n}.mp3"

CATALOG = [
    ("Neon Pulse", "Midnight Arcade", 2024, "#ff3cac", "Synthwave",
     ["Electric Heartbeat", "City of Lasers", "Overdrive", "Pixel Sunset"]),
    ("Luna Vibes", "Velvet Orbit", 2025, "#784ba0", "Lo-fi",
     ["Moonlit Coffee", "Slow Satellites", "Cloud Nine Study"]),
    ("Kairo Waves", "Tropic Static", 2023, "#2b86c5", "House",
     ["Palm Frequency", "Sunburnt Bassline", "Coral Drop", "Ocean Echo"]),
    ("The Zest", "Citrus Riot", 2026, "#ffb800", "Pop Rock",
     ["Lemonade Rebel", "Fizz & Fire", "Hey Summer", "Fresh Squeeze", "Afterglow"]),
]


def seed(db: Session) -> int:
    if db.scalar(select(models.Song).limit(1)):
        return 0
    track = 1
    created = 0
    for artist_name, album_title, year, color, genre, titles in CATALOG:
        artist = models.Artist(name=artist_name)
        album = models.Album(title=album_title, artist=artist, release_year=year, color=color)
        db.add(album)
        for i, title in enumerate(titles, start=1):
            db.add(
                models.Song(
                    title=title,
                    album=album,
                    track_number=i,
                    duration_seconds=300 + (track * 17) % 120,
                    audio_url=_AUDIO.format(n=((track - 1) % 16) + 1),
                    genre=genre,
                )
            )
            track += 1
            created += 1
    db.commit()
    return created


if __name__ == "__main__":
    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        print(f"Seeded {seed(session)} songs")
