"""Local audio files that replace the demo tracks.

Drop files into backend/media named after the song title, e.g. "Om Namaha" -> om-namaha.mp3
(also .m4a, .ogg, .wav, .flac). On startup and on every stream request the API checks the
folder, so adding a file needs no restart. The folder is git-ignored and never uploaded.
"""
import re
from pathlib import Path

from .config import settings

EXTENSIONS = (".mp3", ".m4a", ".ogg", ".wav", ".flac")
MEDIA_TYPES = {".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".wav": "audio/wav", ".flac": "audio/flac"}


def slug(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")


def media_root() -> Path:
    root = Path(settings.media_dir)
    return root if root.is_absolute() else Path(__file__).resolve().parents[1] / root


def local_file(title: str) -> Path | None:
    root = media_root()
    for ext in EXTENSIONS:
        path = root / f"{slug(title)}{ext}"
        if path.is_file():
            return path
    return None
