from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://musicapp:musicapp@localhost:5432/musicapp"
    jwt_secret: str = "dev-only-secret-change-me-in-production-0123456789"
    jwt_expire_minutes: int = 60 * 24 * 7
    cors_origins: str = "http://localhost:5173"
    # The app only shows this part of the catalog.
    catalog_language: str = "Telugu"
    catalog_min_year: int = 1990
    # How much of the top-100 list to load: a count ("10"), "all", or film titles.
    seed_albums: str = "all"
    # Free key from themoviedb.org; enables film posters as album thumbnails.
    tmdb_api_key: str = ""
    # Folder of your own audio files (e.g. om-namaha.mp3). A file named after a song plays
    # instead of the demo track. For local testing only: don't host copyrighted audio.
    media_dir: str = "media"

    @property
    def sqlalchemy_url(self) -> str:
        # Hosted Postgres providers (Neon, Render, Supabase) hand out postgres:// URLs.
        url = self.database_url
        if url.startswith("postgres://"):
            url = "postgresql+psycopg://" + url[len("postgres://"):]
        elif url.startswith("postgresql://"):
            url = "postgresql+psycopg://" + url[len("postgresql://"):]
        return url


settings = Settings()
