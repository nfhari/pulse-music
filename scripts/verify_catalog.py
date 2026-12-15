"""Check backend/app/catalog_data.py against TMDB: film exists in Telugu, year, composer.

    cd backend && .venv/Scripts/python ../scripts/verify_catalog.py
Needs TMDB_API_KEY in backend/.env. Prints only problems.
"""
import re
import sys
from pathlib import Path

import httpx

sys.path.insert(0, ".")
from app.catalog_data import ALBUMS  # noqa: E402
from app.posters import find_movie  # noqa: E402

key = re.search(r"^TMDB_API_KEY=(.*)$", Path(".env").read_text(), re.M).group(1).strip()
c = httpx.Client(timeout=15)


def norm(s):
    return re.sub(r"[^a-z]", "", s.lower())


problems = 0
for film, composer, year, _, _ in ALBUMS:
    best = find_movie(film, year, key, c)
    if not best:
        print(f"NOT FOUND (te): {film} {year}")
        problems += 1
        continue
    y = int((best.get("release_date") or "0")[:4] or 0)
    crew = c.get(f"https://api.themoviedb.org/3/movie/{best['id']}/credits", params={"api_key": key}).json().get("crew", [])
    music = sorted({p["name"] for p in crew if p.get("job") in ("Original Music Composer", "Music", "Music Director", "Songs")})
    issues = []
    if y != year:
        issues.append(f"year {year} vs TMDB {y}")
    surname = norm(composer.split()[-1])[:5]
    if music and not any(surname in norm(m) for m in music):
        issues.append(f"composer {composer!r} vs TMDB {music}")
    if issues:
        problems += 1
        print(f"{film}: " + "; ".join(issues) + f"  [TMDB: {best['title']}]")
print(f"{len(ALBUMS)} checked, {problems} with differences")
