# Pulse Music

A desktop and mobile music app: play, pause, next and previous, search for songs and albums, and saved playlists for daily use.

| Part | Tech | Folder |
| --- | --- | --- |
| UI | React 18, Vite, Framer Motion, installable PWA | `frontend/` |
| API | FastAPI, SQLAlchemy 2, JWT auth | `backend/` |
| Database | PostgreSQL 16 | `docker-compose.yml` |
| Board | Azure DevOps (To Do, In Progress, Code Review, Deployed) | `devops/` |
| CI and review bot | GitHub Actions and Claude | `.github/workflows/` |
| Bug email | Scheduled GitHub Action | `scripts/daily_bug_report.py` |

## Run locally

```powershell
docker compose up -d                       # PostgreSQL on :5432
cd backend; python -m venv .venv; .\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\uvicorn app.main:app --reload   # API on :8000, seeds demo songs on first start
cd ..\frontend; npm install; npm run dev        # UI on http://localhost:5173
```

The catalog is the **top 100 Telugu film albums from 1990 onwards** (`backend/app/catalog_data.py`), with every film, year and composer checked against TMDB (`scripts/verify_catalog.py`). Albums are added 10 at a time: `SEED_ALBUMS=10` loads the first batch, `20` loads the next, and so on, while `all` loads every album. Raising the number adds albums without touching the existing ones or playlists. The API only shows Telugu films from `CATALOG_MIN_YEAR` (1990) onwards. Without Docker, set `DATABASE_URL=sqlite:///./dev.db` for a quick try.

**Your own audio:** put a file named after a song in `backend/media` (for example `naatu-naatu.mp3`) and it plays in place of the demo track. That folder is git-ignored, so the files stay on your PC. Don't host copyrighted audio publicly.

### Licensed audio

Song titles, films, composers and years are real. **The audio is not.** Film soundtracks are copyrighted, so every song plays a royalty-free SoundHelix demo track, and the player labels it "Demo audio". To play the real songs, the app needs a licensed source. Options include a label or aggregator licence, or 30-second previews from a music API whose terms allow it. Put that source's URL in `songs.audio_url`. Nothing else changes.

### Music-reactive player

Audio is streamed through the API (`/api/songs/{id}/stream`, with Range support for seeking), so the browser can analyse it with the Web Audio API. The player card draws a glowing ring of bars around the album disc and a mirrored wave above the seek bar. The card's glow pulses with the bass. Users who turn on "reduce motion" get a still version.

Tests: `cd backend; pytest -q` and `cd frontend; npm run lint; npm test; npm run build`.

Shortcuts: Space plays or pauses, Shift+→ skips to the next song, Shift+← goes back. Phone lock-screen media keys work too.

## Pages

* **Home**: albums, all songs, "Shuffle everything"
* **Search**: live search across songs, films, composers, genres and release year
* **Album**: track list with a Play button
* **Library**: your playlists, where you create new ones
* **Playlist**: play it, remove songs, delete the playlist
* **Sign in / Create account**

## Azure DevOps board

1. Fill in `devops/team.json` with your organization, project, team and each person's email.
2. Create a PAT with *Work Items: Read & write* and *Project and Team: Read & write*, then set it on your PC with `setx AZDO_PAT "<token>"`.
3. `python devops/azure/setup_board.py` prints the plan, and adding `--apply` creates it.

The script sets the Stories board columns to **To Do → In Progress → Code Review → Deployed** (Agile states New, Active, Resolved, Closed). It then creates one epic, 4 features, 12 user stories and 30 tasks, assigned by role. Re-running it skips items that already exist.

Install the **Azure Boards** app on the GitHub repo so `AB#123` in a commit or PR links the work item and moves it when the PR merges.

## PR automation and review bot

`pr-pipeline.yml` runs on every PR:

1. **Checks**: backend tests (plus a smoke test on real PostgreSQL), then frontend lint, tests and build.
2. **Claude review**: Claude reads the diff. If it knows the fix for a problem or a failing check, it commits the fix to the PR branch (`review-bot: …`), which re-runs the checks. It then posts a summary ending in `VERDICT: CLEAN` or `VERDICT: NEEDS_WORK`.
3. **Asks before approving**: once checks are green and the review is clean, the bot comments *"may I approve this PR? Reply /approve"*.
4. When the lead replies **/approve**, `approve-on-command.yml` re-checks that everything is green and approves the PR as the bot.

GitHub doesn't let a PR's author approve their own PR, so the bot runs as a **GitHub App**. One-time setup:

* Create a GitHub App (Settings → Developer settings → GitHub Apps) with *Contents: Read & write*, *Pull requests: Read & write* and *Checks: Read*. Install it on the repo.
* Repo **variables**: `REVIEW_BOT_APP_ID`, `LEAD_GITHUB_USER`.
* Repo **secrets**: `REVIEW_BOT_PRIVATE_KEY`, `ANTHROPIC_API_KEY`.
* Branch protection on `main`: require the `backend` and `frontend` checks and 1 approving review.

## Hosting (free tiers)

* **Frontend → Vercel**: import the repo, set Root Directory to `frontend` and `VITE_API_URL` to the API's URL. Every PR gets a preview deployment.
* **API → Render** (free web service, `render.yaml`): it sleeps when idle, so the first request after a while is slow.
* **PostgreSQL → Neon** (free tier): copy the connection string into the API's `DATABASE_URL`.

## Daily bug email

`daily-bug-report.yml` runs at 09:00 IST. It lists open bugs from Azure DevOps (or GitHub Issues labelled `bug` when `BUG_SOURCE=github`) by severity, owner and age, and flags bugs older than a week.

* Variables: `BUG_REPORT_TO`, `MAIL_FROM`, `AZDO_ORG_URL`, `AZDO_PROJECT`, and optionally `BUG_SOURCE` and `SMTP_HOST`.
* Secrets: `AZDO_PAT`, `SMTP_USER`, `SMTP_PASSWORD` (for Gmail, use an app password).
* To test it, run it by hand from the Actions tab with *dry run* ticked, which prints the email instead of sending it.

## Film posters

Album thumbnails use each film's poster from [TMDB](https://www.themoviedb.org). Get a free API key (themoviedb.org ? Settings ? API) and put it in `backend/.env` as `TMDB_API_KEY=...`. On startup, the API looks up posters for albums that don't have one yet. Images load from TMDB's CDN and are never copied into the repo. TMDB's terms require a credit, which the sidebar shows (and the Home page shows on phones). Without a key, albums keep their gradient covers.

