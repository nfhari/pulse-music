from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import models, schemas
from ..db import get_db
from ..security import current_user, optional_user_id
from .catalog import _get_song, in_catalog

router = APIRouter(prefix="/api", tags=["charts"])


@router.post("/songs/{song_id}/play", status_code=status.HTTP_204_NO_CONTENT)
def record_play(song_id: int, db: Session = Depends(get_db), user_id: int | None = Depends(optional_user_id)):
    """The player calls this once a song has played for 30 seconds (or to its end)."""
    song = _get_song(db, song_id)
    db.add(models.PlayEvent(song_id=song.id, user_id=user_id))
    db.commit()


@router.get("/charts/top", response_model=list[schemas.ChartEntry])
def top_songs(
    days: int = Query(7, ge=1, le=90),
    limit: int = Query(25, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Most-played songs over the last `days` days (default: top 25 this week)."""
    since = datetime.now(timezone.utc) - timedelta(days=days)
    plays = func.count(models.PlayEvent.id).label("plays")
    rows = db.execute(
        select(models.Song, plays)
        .join(models.PlayEvent, models.PlayEvent.song_id == models.Song.id)
        .join(models.Song.album)
        .where(models.PlayEvent.played_at >= since, in_catalog())
        .group_by(models.Song.id)
        .order_by(plays.desc(), func.max(models.PlayEvent.played_at).desc())
        .limit(limit)
    ).unique().all()
    return [schemas.ChartEntry(rank=i, plays=n, song=s) for i, (s, n) in enumerate(rows, start=1)]


@router.get("/charts/recent", response_model=list[schemas.RecentEntry])
def recently_added(limit: int = Query(25, ge=1, le=100), db: Session = Depends(get_db)):
    """The newest songs in the catalog."""
    songs = db.scalars(
        select(models.Song)
        .join(models.Song.album)
        .where(in_catalog())
        .order_by(models.Song.added_at.desc(), models.Song.id.desc())
        .limit(limit)
    ).unique().all()
    return [schemas.RecentEntry(added_at=s.added_at, song=s) for s in songs]


def _rating_summary(db: Session, song_id: int, user_id: int | None) -> schemas.RatingSummary:
    avg, count = db.execute(
        select(func.avg(models.Rating.stars), func.count(models.Rating.id)).where(models.Rating.song_id == song_id)
    ).one()
    mine = None
    if user_id is not None:
        mine = db.scalar(select(models.Rating.stars).where(models.Rating.song_id == song_id, models.Rating.user_id == user_id))
    return schemas.RatingSummary(
        song_id=song_id, average=round(float(avg), 2) if avg is not None else None, count=count, mine=mine
    )


@router.get("/songs/{song_id}/rating", response_model=schemas.RatingSummary)
def get_rating(song_id: int, db: Session = Depends(get_db), user_id: int | None = Depends(optional_user_id)):
    """Average stars, number of ratings, and the signed-in listener's own rating (if any)."""
    _get_song(db, song_id)
    return _rating_summary(db, song_id, user_id)


@router.put("/songs/{song_id}/rating", response_model=schemas.RatingSummary)
def rate_song(
    song_id: int,
    body: schemas.RatingIn,
    db: Session = Depends(get_db),
    user: models.User = Depends(current_user),
):
    """Rate a song 1-5 stars. Rating it again replaces the earlier rating."""
    _get_song(db, song_id)
    rating = db.scalar(select(models.Rating).where(models.Rating.song_id == song_id, models.Rating.user_id == user.id))
    if rating is None:
        db.add(models.Rating(song_id=song_id, user_id=user.id, stars=body.stars))
    else:
        rating.stars = body.stars
    db.commit()
    return _rating_summary(db, song_id, user.id)


@router.delete("/songs/{song_id}/rating", status_code=status.HTTP_204_NO_CONTENT)
def clear_rating(song_id: int, db: Session = Depends(get_db), user: models.User = Depends(current_user)):
    db.query(models.Rating).filter_by(song_id=song_id, user_id=user.id).delete()
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/charts/top-rated", response_model=list[schemas.RatedEntry])
def top_rated(limit: int = Query(20, ge=1, le=100), db: Session = Depends(get_db)):
    """Highest average rating first; ties go to the song with more ratings, then the most recently rated."""
    avg = func.avg(models.Rating.stars).label("average")
    count = func.count(models.Rating.id).label("count")
    rows = db.execute(
        select(models.Song, avg, count)
        .join(models.Rating, models.Rating.song_id == models.Song.id)
        .join(models.Song.album)
        .where(in_catalog())
        .group_by(models.Song.id)
        .order_by(avg.desc(), count.desc(), func.max(models.Rating.rated_at).desc())
        .limit(limit)
    ).unique().all()
    return [
        schemas.RatedEntry(rank=i, average=round(float(a), 2), count=n, song=s)
        for i, (s, a, n) in enumerate(rows, start=1)
    ]
