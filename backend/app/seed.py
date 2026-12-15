"""Seed the catalog: Telugu film songs from 1985 onwards.

Song titles, films (albums), composers and release years are real. The audio is a placeholder:
film soundtracks are copyrighted, so every song plays one of SoundHelix's royalty-free demo
tracks until licensed audio is wired in (see README, "Licensed audio").

By default only one album (Geethanjali) is loaded, for testing. Set SEED_ALBUMS=all to load
every film below, or a comma-separated list of film titles.

Run with:  python -m app.seed
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models
from .config import settings
from .db import Base, SessionLocal, engine

DEMO_AUDIO = "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-{n}.mp3"

# (film, composer, year, accent colour, genre, [songs])
CATALOG = [
    ("Swathi Muthyam", "Ilaiyaraaja", 1986, "#ff8a3d", "Melody",
     ["Suvvi Suvvi", "Manasu Palike", "Laali Laali", "Dharmam Sharanam"]),
    ("Geethanjali", "Ilaiyaraaja", 1989, "#00c2a8", "Melody",
     ["Om Namaha", "Aamani Paadave", "Jallanta Kavvinta", "O Priya Priya", "Nandikonda Vaagullona"]),
    ("Siva", "Ilaiyaraaja", 1989, "#ff3b3b", "Mass",
     ["Botany Paatamundi", "Anando Brahma"]),
    ("Jagadeka Veerudu Athiloka Sundari", "Ilaiyaraaja", 1990, "#b45cff", "Fantasy",
     ["Abbanee Teeyani Debba", "Andalalo Aho Mahodayam", "Yamaho Nee Yama Yama Andam"]),
    ("Gharana Mogudu", "M. M. Keeravani", 1992, "#ffb800", "Mass",
     ["Bangaru Kodipetta"]),
    ("Roja", "A. R. Rahman", 1992, "#ff3cac", "Melody",
     ["Chinni Chinni Aasa"]),
    ("Annamayya", "M. M. Keeravani", 1997, "#f5c542", "Devotional",
     ["Vinnapalu Vinavale"]),
    ("Tholi Prema", "Deva", 1998, "#ff5fa2", "Romantic",
     ["Emaindo Emo Ee Vela", "Gagananiki Udayam Okkate", "Ee Manase"]),
    ("Nuvve Kavali", "Koti", 2000, "#4dabf7", "Romantic",
     ["Anaganaga Aakasam Undi", "Kallaloki Kallu Petti"]),
    ("Kushi", "Mani Sharma", 2001, "#ff6b3d", "Romantic",
     ["Ammaye Sannaga", "Cheliya Cheliya", "Yeh Mera Jahan"]),
    ("Okkadu", "Mani Sharma", 2003, "#e8590c", "Mass",
     ["Cheppave Chirugali", "Sahasam Swasaga"]),
    ("Arya", "Devi Sri Prasad", 2004, "#7950f2", "Dance",
     ["Aa Ante Amalapuram", "Feel My Love", "Takadhimitom"]),
    ("Bommarillu", "Devi Sri Prasad", 2006, "#20c997", "Romantic",
     ["Appudo Ippudo", "Bommani Geesthe"]),
    ("Magadheera", "M. M. Keeravani", 2009, "#c92a2a", "Epic",
     ["Dheera Dheera", "Panchadara Bomma", "Jorsey"]),
    ("Ye Maaya Chesave", "A. R. Rahman", 2010, "#339af0", "Romantic",
     ["Kundanapu Bomma", "Ee Hrudayam", "Vintunnavaa"]),
    ("Baahubali: The Beginning", "M. M. Keeravani", 2015, "#fab005", "Epic",
     ["Dhivara", "Manohari", "Pacha Bottesina"]),
    ("Geetha Govindam", "Gopi Sundar", 2018, "#f783ac", "Romantic",
     ["Inkem Inkem Inkem Kaavaale", "Vachindamma"]),
    ("Ala Vaikunthapurramuloo", "Thaman S", 2020, "#22b8cf", "Dance",
     ["Samajavaragamana", "Ramuloo Ramulaa", "Butta Bomma"]),
    ("Pushpa: The Rise", "Devi Sri Prasad", 2021, "#d9480f", "Mass",
     ["Srivalli", "Oo Antava", "Saami Saami"]),
    ("RRR", "M. M. Keeravani", 2022, "#e03131", "Folk",
     ["Naatu Naatu", "Dosti", "Komuram Bheemudo"]),
    ("Sita Ramam", "Vishal Chandrashekhar", 2022, "#9775fa", "Melody",
     ["Oh Sita Hey Rama", "Inthandham"]),
]


def wanted_catalog():
    """The films to load, from the SEED_ALBUMS setting (default: one album, for testing)."""
    choice = settings.seed_albums.strip()
    if choice.lower() == "all":
        return CATALOG
    names = {n.strip().lower() for n in choice.split(",") if n.strip()}
    return [c for c in CATALOG if c[0].lower() in names]


def seed(db: Session) -> int:
    catalog = wanted_catalog()
    have = set(db.scalars(select(models.Album.title)).all())
    if have == {c[0] for c in catalog}:
        return 0
    # Catalog changed (or an older demo database): rebuild it. Playlists that point at
    # removed songs lose those songs.
    if have:
        for table in (models.PlaylistSong, models.Song, models.Album, models.Artist):
            db.query(table).delete()
        db.commit()

    artists: dict[str, models.Artist] = {}
    n = 0
    for film, composer, year, color, genre, titles in catalog:
        artist = artists.setdefault(composer, models.Artist(name=composer))
        album = models.Album(title=film, artist=artist, release_year=year, color=color, language="Telugu")
        db.add(album)
        for track, title in enumerate(titles, start=1):
            db.add(models.Song(
                title=title,
                album=album,
                track_number=track,
                duration_seconds=0,  # real length comes from the audio file when it loads
                audio_url=DEMO_AUDIO.format(n=(n % 16) + 1),
                genre=genre,
            ))
            n += 1
    db.commit()
    return n


if __name__ == "__main__":
    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        print(f"Seeded {seed(session)} songs")
