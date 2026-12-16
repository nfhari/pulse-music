from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class ArtistOut(ORM):
    id: int
    name: str
    image_url: str | None = None


class AlbumBrief(ORM):
    id: int
    title: str
    cover_url: str | None = None
    release_year: int | None = None
    color: str
    language: str = "Telugu"
    artist: ArtistOut


class SongOut(ORM):
    id: int
    title: str
    has_own_audio: bool = False
    track_number: int
    duration_seconds: int
    audio_url: str
    genre: str | None = None
    album: AlbumBrief


class AlbumOut(AlbumBrief):
    songs: list["SongInAlbum"] = []


class SongInAlbum(ORM):
    id: int
    title: str
    has_own_audio: bool = False
    track_number: int
    duration_seconds: int
    audio_url: str
    genre: str | None = None


AlbumOut.model_rebuild()


class AlbumOfArtist(ORM):
    id: int
    title: str
    cover_url: str | None = None
    release_year: int | None = None
    color: str


class ArtistDetail(ArtistOut):
    albums: list[AlbumOfArtist]
    song_count: int
    genres: list[str]


class SearchResults(BaseModel):
    songs: list[SongOut]
    albums: list[AlbumBrief]
    artists: list[ArtistOut]


class RegisterIn(BaseModel):
    email: EmailStr
    display_name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(ORM):
    id: int
    email: str
    display_name: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class PlaylistCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)


class PlaylistSummary(ORM):
    id: int
    name: str
    song_count: int = 0
    # Up to 4 different albums from the list, for an album-style collage cover.
    covers: list[AlbumBrief] = []


class PlaylistOut(ORM):
    id: int
    name: str
    songs: list[SongOut]


class AddSongIn(BaseModel):
    song_id: int


class ChartEntry(BaseModel):
    rank: int
    plays: int
    song: SongOut


class RecentEntry(BaseModel):
    added_at: datetime | None
    song: SongOut


class RatingIn(BaseModel):
    stars: int = Field(ge=1, le=5)


class RatingSummary(BaseModel):
    song_id: int
    average: float | None
    count: int
    mine: int | None


class RatedEntry(BaseModel):
    rank: int
    average: float
    count: int
    song: SongOut
