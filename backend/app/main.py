from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .db import Base, SessionLocal, add_missing_columns, engine
from .routers import auth, catalog, charts, playlists
from .posters import fill_posters_in_background
from .seed import seed


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Tables are created on startup; switch to Alembic migrations once the schema settles.
    Base.metadata.create_all(engine)
    add_missing_columns()
    with SessionLocal() as db:
        seed(db)
    fill_posters_in_background()
    yield


app = FastAPI(title="Pulse Music API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(catalog.router)
app.include_router(playlists.router)
app.include_router(charts.router)


@app.get("/api/health", tags=["meta"])
def health():
    return {"status": "ok"}
