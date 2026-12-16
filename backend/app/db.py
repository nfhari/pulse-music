from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import settings

_url = settings.sqlalchemy_url
_kwargs = {"connect_args": {"check_same_thread": False}} if _url.startswith("sqlite") else {"pool_pre_ping": True}
engine = create_engine(_url, **_kwargs)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def add_missing_columns() -> None:
    """create_all() makes new tables but never alters old ones. Add columns introduced later.

    (Switch to Alembic once the schema settles; this keeps existing local databases working.)
    """
    from sqlalchemy import inspect, text

    insp = inspect(engine)
    if "songs" in insp.get_table_names():
        cols = {c["name"] for c in insp.get_columns("songs")}
        if "added_at" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE songs ADD COLUMN added_at TIMESTAMP"))
                conn.execute(text("UPDATE songs SET added_at = CURRENT_TIMESTAMP"))
