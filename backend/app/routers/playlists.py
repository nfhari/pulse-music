from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import models, schemas
from ..db import get_db
from ..security import current_user

router = APIRouter(prefix="/api/playlists", tags=["playlists"])


def _owned(db: Session, playlist_id: int, user: models.User) -> models.Playlist:
    playlist = db.get(models.Playlist, playlist_id)
    if playlist is None or playlist.owner_id != user.id:
        raise HTTPException(404, "Playlist not found")
    return playlist


def _out(playlist: models.Playlist) -> schemas.PlaylistOut:
    return schemas.PlaylistOut(id=playlist.id, name=playlist.name, songs=[i.song for i in playlist.items])


@router.get("", response_model=list[schemas.PlaylistSummary])
def my_playlists(user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.execute(
        select(models.Playlist, func.count(models.PlaylistSong.id))
        .outerjoin(models.PlaylistSong)
        .where(models.Playlist.owner_id == user.id)
        .group_by(models.Playlist.id)
        .order_by(models.Playlist.created_at.desc(), models.Playlist.id.desc())
    ).all()
    return [schemas.PlaylistSummary(id=p.id, name=p.name, song_count=n, covers=_covers(p)) for p, n in rows]


def _covers(playlist: models.Playlist, size: int = 4) -> list[models.Album]:
    seen: dict[int, models.Album] = {}
    for item in playlist.items:
        seen.setdefault(item.song.album.id, item.song.album)
        if len(seen) == size:
            break
    return list(seen.values())


@router.post("", response_model=schemas.PlaylistOut, status_code=status.HTTP_201_CREATED)
def create_playlist(
    body: schemas.PlaylistCreate, user: models.User = Depends(current_user), db: Session = Depends(get_db)
):
    playlist = models.Playlist(name=body.name.strip(), owner_id=user.id)
    db.add(playlist)
    db.commit()
    db.refresh(playlist)
    return _out(playlist)


@router.get("/{playlist_id}", response_model=schemas.PlaylistOut)
def get_playlist(playlist_id: int, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    return _out(_owned(db, playlist_id, user))


@router.patch("/{playlist_id}", response_model=schemas.PlaylistOut)
def rename_playlist(
    playlist_id: int,
    body: schemas.PlaylistCreate,
    user: models.User = Depends(current_user),
    db: Session = Depends(get_db),
):
    playlist = _owned(db, playlist_id, user)
    playlist.name = body.name.strip()
    db.commit()
    return _out(playlist)


@router.delete("/{playlist_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_playlist(playlist_id: int, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    db.delete(_owned(db, playlist_id, user))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{playlist_id}/songs", response_model=schemas.PlaylistOut)
def add_song(
    playlist_id: int,
    body: schemas.AddSongIn,
    user: models.User = Depends(current_user),
    db: Session = Depends(get_db),
):
    playlist = _owned(db, playlist_id, user)
    if db.get(models.Song, body.song_id) is None:
        raise HTTPException(404, "Song not found")
    if any(i.song_id == body.song_id for i in playlist.items):
        return _out(playlist)
    position = max((i.position for i in playlist.items), default=-1) + 1
    playlist.items.append(models.PlaylistSong(song_id=body.song_id, position=position))
    db.commit()
    db.refresh(playlist)
    return _out(playlist)


@router.delete("/{playlist_id}/songs/{song_id}", response_model=schemas.PlaylistOut)
def remove_song(
    playlist_id: int, song_id: int, user: models.User = Depends(current_user), db: Session = Depends(get_db)
):
    playlist = _owned(db, playlist_id, user)
    playlist.items = [i for i in playlist.items if i.song_id != song_id]
    db.commit()
    db.refresh(playlist)
    return _out(playlist)
