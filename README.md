# GameZone

GameZone lets gaming club visitors browse games and services, save favorites and book sessions. Staff can manage the catalog and track attendance.

The project is a full-stack SPA built with **FastAPI + React + PostgreSQL + Nginx**, wired for Docker Compose.

- **Frontend** — React + Vite SPA with public pages, a personal account and an admin panel.
- **Supabase Auth** handles registration, sign-in, email changes, sessions and token verification.
- **Backend** — FastAPI on Uvicorn, using async SQLAlchemy and asyncpg. It takes the owner ID from the verified Supabase token.
- **Local PostgreSQL** stores games, services, game-service links, bookings, profiles, favorite games and club attendance. FastAPI initializes the schema at startup.
- **Nginx** routes `/api/`, `/uploads/`, `/docs`, `/redoc`, `/openapi.json` and `/hello` to FastAPI and serves the SPA through the frontend container.
- **Adminer** — lightweight DB web UI.

## Table of contents

- [Quick start](#quick-start)
- [Services and ports](#services-and-ports)
- [Frontend pages](#frontend-pages)
- [API](#api)
- [Avatar storage](#avatar-storage)
- [Environment variables](#environment-variables)
- [Development](#development)
- [Make targets](#make-targets)
- [Project structure](#project-structure)

## Quick start

From the repository root, create the environment file if needed (PowerShell).

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

For sign-in, profiles and administration, set `SUPABASE_URL` and `SUPABASE_KEY` in `.env` before building. Use the project URL and publishable key from the same Supabase project. Leave both blank to run the public catalog with authentication disabled.

```bash
# start the whole stack in Docker (build + run in background)
docker compose up --build -d

# follow logs
docker compose logs -f
```

Open <http://localhost> for the full app. Use `docker compose stop` to stop the stack. The PostgreSQL volume and the host's `uploads/` directory persist across container rebuilds.

### Frontend via npm (local dev)

```bash
make front-install   # npm ci
make front-up        # Vite dev server on http://localhost:3000
```

The Vite dev server proxies `/api`, `/uploads`, `/docs`, `/openapi.json` and `/hello` to `http://localhost:8080` (see `apps/frontend/vite.config.js`). Start the backend separately (`make back-up` or local Uvicorn).

## Services and ports

| Service    | Container  | Image / build stage       | Host port                | Description                                      |
| ---------- | ---------- | ------------------------- | ------------------------ | ------------------------------------------------ |
| `nginx`    | `nginx`    | `Dockerfile` → `nginx`    | `80`                     | Entry point: frontend + API reverse proxy        |
| `frontend` | `frontend` | `Dockerfile` → `frontend` | `${FRONTEND_PORT:-3000}` | React build served by Nginx                      |
| `fastapi`  | `fastapi`  | `Dockerfile` → `fastapi`  | `${APP_PORT:-8080}`      | Uvicorn running `apps/backend/main.py`           |
| `database` | `database` | `Dockerfile` → `database` | `${DB_PORT:-5432}`       | PostgreSQL (`postgres_data` volume)              |
| `adminer`  | `adminer`  | `Dockerfile` → `adminer`  | `${ADMINER_PORT:-8081}`  | Database web UI                                  |

Useful URLs:

| URL                             | What it is                                                            |
| ------------------------------- | --------------------------------------------------------------------- |
| <http://localhost/>             | GameZone web app (via Nginx)                                          |
| <http://localhost/docs>         | Swagger UI                                                            |
| <http://localhost/openapi.json> | OpenAPI schema                                                        |
| <http://localhost:3000/>        | Vite during local development, or static files only in the full Docker stack |
| <http://localhost:8081/>        | Adminer (System: `PostgreSQL`, Server: `database`, User: `admin`, DB: `mydb`) |

Compose files:

| File                      | Starts                                    |
| ------------------------- | ----------------------------------------- |
| `docker-compose.yml`      | Full Docker stack (default)               |
| `docker-compose.back.yml` | Backend + database + adminer + nginx      |

Local frontend dev is run via npm (`make front-up`), not via a separate Compose file.

## Frontend pages

| Route        | Access         | Description                                                       |
| ------------ | -------------- | ----------------------------------------------------------------- |
| `/`          | public         | Home: hero, features, games catalog, favorites, promo, reviews, FAQ, request form |
| `/about`     | public         | About GameZone                                                    |
| `/login`     | public         | Sign in (Supabase)                                                |
| `/register`  | public         | Sign up (Supabase)                                                |
| `/profile`   | authenticated  | Contact details, avatar, email, favorite games and bookings |
| `/admin`     | authenticated  | Catalog management, SQL export and club monitoring |
| `/games`, `/services`, `/game-services` | redirect | Legacy links redirect to `/admin` |

Guests opening `/profile` or `/admin` go to `/login` and return to the requested page after sign-in. Any signed-in user can open the admin panel and mark arrivals and departures. GameZone currently has no separate admin role.

### Personal account

- **Contact details.** The profile header shows the avatar, name, email and phone. Name and phone edits update Supabase Auth metadata (`full_name` and `contact_phone`) and the local `profiles` table. Opening the profile refreshes the local copy from Supabase, including the current email. Existing local details populate missing metadata keys. Supabase Auth handles email changes and any required confirmation.
- **Favorite games.** The catalog and profile share the signed-in user's favorites by game ID. On sign-in, GameZone matches legacy titles from `gamezone-favorites` in browser storage against the catalog. It removes each migrated game from browser storage once the server confirms it. Favorite services stay in the browser.
- **Bookings.** Under “Мои записи”, choose a game, active service, date, local time and zone. The list shows active and cancelled sessions. Cancelling keeps the record in the user's history.

### AI assistant

Open **ИИ-чат** in the bottom right corner of any page. Guests and signed-in visitors can ask about games, prices and booking steps. The assistant cannot check availability or make reservations. You can expand, minimize or clear the chat. The conversation is saved in browser localStorage and restored after a reload. The guest and each signed-in account have separate histories on the same browser. Clearing the chat clears the current history. If localStorage is unavailable, the chat continues in memory for the current page.

Set `DEEPSEEK_API_KEY` in the root `.env` using a [DeepSeek API key](https://platform.deepseek.com/api_keys). Restart local FastAPI or run `docker compose up -d --force-recreate --no-deps fastapi` for an existing Docker stack. Keep the key on the server. Without a key, chat returns HTTP 503 and other features remain available.

FastAPI sends [DeepSeek Flash](https://api-docs.deepseek.com/) the question, up to five previous exchanges and a selection of public games and active services with prices. GameZone does not store chats in PostgreSQL. All visitors share a limit of 20 requests per minute per FastAPI process across both API prefixes.

### Club monitoring

Open **Администрирование → Мониторинг**. Each card shows the seat, zone, guest, game, elapsed time and arrival status. Select **Пришёл** to record an arrival and **Ушёл** to freeze the elapsed time. The next arrival starts a new timer. The tab fetches the latest snapshot every five seconds while open and displays the time of the last successful refresh.

When `club_checkins` is empty, the first request generates six sample visits across zones A, B, C and VIP. Each visit references a catalog game when available and keeps a snapshot of its title. PostgreSQL retains the sample visits and check-ins across polls and reloads. The monitor reads attendance independently of personal bookings.

## API

See [Swagger UI](http://localhost/docs) for request and response schemas. The frontend uses `/api`. All routes listed under `/api/` below also accept the `/api/v1/` prefix, except the already versioned legacy `/api/v1/users` route.

For protected routes, send `Authorization: Bearer <supabase-access-token>`. A missing or invalid token returns HTTP 401 with `{"error": "..."}`. Profile, favorite and booking operations are scoped to the current user. Club attendance is shared among signed-in users.

### Profile, favorites, bookings and attendance

All endpoints in this table require authentication.

| Method | Path | Behavior |
| ------ | ---- | -------- |
| GET | `/api/profile` | Synchronize and return the profile, creating it on first access. |
| PUT | `/api/profile` | Update `full_name` and/or `phone`. Omitted fields keep their values. |
| POST | `/api/games/{id}/cover` | Upload or replace a game cover as its owner. |
| POST | `/api/profile/avatar` | Upload a multipart `file` and receive `avatar_url`. |
| GET | `/api/favorites` | List favorites with `game_id`, `created_at` and a nested `game` object. |
| POST | `/api/favorites` | Add `{"game_id": 1}`. Repeating the request returns the same favorite. |
| DELETE | `/api/favorites/{game_id}` | Remove the game from favorites. Returns 204. |
| GET | `/api/bookings/my` | List dated bookings with game and service titles, newest first. |
| POST | `/api/bookings` | Create an active booking with `game_id`, `service_id`, `session_date`, `session_time` and `room`. Returns 201. |
| PATCH | `/api/bookings/{id}/cancel` | Set the booking status to `cancelled`. |
| POST | `/api/club/monitor/{id}/checkout` | Record departure time and clear `is_present`. |
| GET | `/api/club/monitor` | Return seat and guest details, game, start time, elapsed minutes and arrival status. |
| POST | `/api/club/monitor/{id}/checkin` | Set `is_present` to true for the monitor row ID and return the updated row. |

### Catalog and legacy routes

The `game_services` table holds both undated catalog links and dated bookings. Public `/api/game-services` reads and catalog edits only cover undated links. Catalog writes require sign-in, and only the owner can update or delete a row. Rows with a null owner are read-only.

| Method | Path                        | Auth | Description                                  |
| ------ | --------------------------- | ---- | -------------------------------------------- |
| `GET`  | `/hello`                    | no   | Health check, returns `{"status":200,...}`   |
| `POST` | `/api/chat`                 | no   | Send `{"message":"How do I book?","history":[]}` and receive `{"reply":"..."}`. Optional history contains `{question, answer}` pairs. |
| `GET`  | `/api/games`                | no   | List games                                   |
| `GET`  | `/api/games/{item_id}`           | no   | Get one game                                 |
| `POST` | `/api/games`                | yes  | Create a game                                |
| `PUT`  | `/api/games/{item_id}`           | yes  | Update own game                              |
| `DELETE` | `/api/games/{item_id}`         | yes  | Delete own game                              |
| `GET`  | `/api/services`             | no   | List club services                           |
| `GET`  | `/api/services/{item_id}`        | no   | Get one service                              |
| `POST` | `/api/services`             | yes  | Create a service                             |
| `PUT`  | `/api/services/{item_id}`        | yes  | Update own service                           |
| `DELETE` | `/api/services/{item_id}`      | yes  | Delete own service                           |
| `GET`  | `/api/game-services`        | no   | List game-service links (includes `game_title`/`service_title`) |
| `GET`  | `/api/game-services/{item_id}`   | no   | Get one link                                 |
| `POST` | `/api/game-services`        | yes  | Create a link                                |
| `PUT`  | `/api/game-services/{item_id}`   | yes  | Update own link                              |
| `DELETE` | `/api/game-services/{item_id}` | yes  | Delete own link                              |
| `POST` | `/api/v1/users`             | no   | Create a local DB user (`username`, `email`, `password`) |

The legacy `POST /api/v1/users` endpoint writes a local user record. Use `/register` to create a Supabase account for the SPA.

Example of an authenticated catalog write using a Supabase session token:

```bash
curl -X POST http://localhost/api/games \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <supabase-access-token>" \
  -d '{"title":"Dota 2","genre":"moba","price":300,"rating":4.7,"match_format":"5x5","is_hot":true}'
```

## Avatar storage

Send a JPEG, PNG or WebP image as the `file` field of a `multipart/form-data` request. The API accepts up to 5 MiB and 20 megapixels. It scales the image to fit within 1024 × 1024 pixels and saves a WebP file under `uploads/avatars/` at the repository root.

In **Администрирование → Игры**, select **Обложка** on a game you created. Covers use the same format and size limits as avatars. The API stores them under `uploads/games/` and records their paths in `games.cover_url`.

For avatars, PostgreSQL stores the relative URL in `profiles.avatar_url`. FastAPI serves the file publicly at `/uploads/avatars/<filename>.webp`. Both Compose files bind `./uploads` to `/app/uploads` in the FastAPI container. Include this directory alongside the PostgreSQL volume in backups.

## Environment variables

All variables live in `.env` (see `.env.example`).

> Save `.env` and `.env.example` as UTF-8 **without BOM**. Docker Compose 2.38 may fail on a BOM with `failed to execute bake: read |0: file already closed`. Temporary workaround (PowerShell): `$env:COMPOSE_BAKE="false"`.

| Variable        | Default              | Used by           | Description                                             |
| --------------- | -------------------- | ----------------- | ------------------------------------------------------- |
| `DB_HOST`       | `localhost`          | backend           | DB host (`database` inside Docker)                      |
| `DB_PORT`       | `5432`               | backend, database | PostgreSQL port                                         |
| `DB_NAME`       | `mydb`               | backend, database | Database name                                           |
| `DB_USER`       | `admin`              | backend, database | Database user                                           |
| `DB_PASS`       | `pass`               | backend, database | Database password                                       |
| `DB_SCHEME`     | `postgresql+asyncpg` | backend           | SQLAlchemy async driver                                 |
| `SUPABASE_URL`  | —                    | frontend, backend | Supabase project URL (auth + token verification)        |
| `SUPABASE_KEY`  | —                    | frontend, backend | Supabase publishable/anon key (never `service_role`)    |
| `DEEPSEEK_API_KEY` | —                 | backend           | Optional key for the [AI assistant](#ai-assistant) |
| `APP_PORT`      | `8080`               | fastapi           | Uvicorn port                                            |
| `ADMINER_PORT`  | `8081`               | adminer           | Adminer host port                                       |
| `FRONTEND_PORT` | `3000`               | frontend          | Frontend container host port                            |

Compose sets the backend's database address to `database:5432`. Local processes use the host and port in `.env`.

Docker embeds the public Supabase settings in the frontend build. After changing them, run `docker compose up --build -d frontend fastapi`. For local development, restart Vite and FastAPI.

## Development

### Backend (local)

```bash
python -m venv .venv
.venv\Scripts\activate          # Windows
poetry env use python
poetry install                  # or: pip install -r requirements.txt
```

Run the API with autoreload (from the repo root, so `PYTHONPATH` resolves `apps`/`database`):

```bash
set PYTHONPATH=%CD%
python -m uvicorn apps.backend.main:app --reload --port 8080
```

### Frontend (local)

```bash
cd apps/frontend
npm install
npm run dev                     # http://localhost:3000, /api proxied to :8080
```

Vite reads `.env` from the repository root (`envDir` in `apps/frontend/vite.config.js`), so frontend and backend share the same `SUPABASE_URL` and `SUPABASE_KEY`.

### Build the frontend bundle

```bash
cd apps/frontend
npm run build                   # -> apps/frontend/dist
```

### Dependencies (Poetry)

```bash
poetry add <package>
poetry install
poetry export --without-hashes -o requirements.txt
```

The same steps are available as make targets:

```bash
make deps          # venv + Poetry + dependencies (full local setup)
make deps-add      # add a dependency: make deps-add DEP=requests
make deps-export   # refresh requirements.txt from poetry.lock
```

### Seed data

### User and attendance relationships

The integer primary key users.id remains available for legacy accounts. The unique users.user_id stores the Supabase Auth ID for signed-in accounts and a generated UUID for local accounts. Profiles reference this key once per user. Games, services, bookings, favorites and club visits reference the same key. Supabase account contact data lives in profiles.

For club_checkins, user_id identifies the guest when known, marked_by identifies the last person to change attendance, and game_id references games.id. Anonymous visits keep a null user_id.

FastAPI migrates existing databases on startup under a transaction lock. It imports distinct user IDs from existing records and matches visits by exact game title. It never merges accounts by email or guest name.

Any `*.sql` files placed in `database/dumps/` are executed by the PostgreSQL container on first initialization (empty DB volume only).

## Make targets

```bash
# Docker Compose
make help          # list all targets
make up            # build + start full Docker stack
make down          # stop and remove containers (drops volumes)
make logs          # follow logs of all services
make ps            # container status
make restart       # restart all services
make back-up       # backend stack only (docker-compose.back.yml)
make back-down     # remove backend stack and its volumes
make back-logs     # follow backend logs

# Frontend (npm)
make front-install # install frontend dependencies (npm ci)
make front-up      # start frontend dev server (npm run dev)
make front-build   # build frontend (npm run build)
make front-preview # preview production build (npm run preview)

# Dependency control
make venv          # create .venv
make install-poetry
make poetry-env
make deps          # full local setup: venv + Poetry + dependencies
make deps-install
make deps-export
make deps-add      # make deps-add DEP=requests
make deps-update
```

## Project structure

```text
GAMEZONE/
├── apps/
│   ├── backend/                     # FastAPI application
│   │   ├── main.py                  # app entrypoint, CORS, error handlers, /hello
│   │   ├── api/v1/
│   │   │   ├── __init__.py          # /api and /api/v1 routers
│   │   │   ├── crud.py              # generic SQLAlchemy CRUD router
│   │   │   ├── deps.py              # Supabase Bearer token verification
│   │   │   ├── games.py             # /games endpoints
│   │   │   ├── services.py          # /services endpoints
│   │   │   ├── game_services.py     # /game-services endpoints
│   │   │   ├── profile.py           # profile and avatar uploads
│   │   │   ├── favorites.py         # favorite games
│   │   │   ├── bookings.py          # personal bookings and cancellation
│   │   │   ├── club.py              # monitoring and check-ins
│   │   │   ├── chat.py              # DeepSeek assistant and catalog context
│   │   │   └── user.py              # POST /api/v1/users
│   │   └── schemas/                 # Pydantic request/response models
│   └── frontend/                    # React + Vite application
│       ├── index.html
│       ├── package.json
│       ├── vite.config.js           # envDir=repo root, /api proxy to :8080
│       └── src/
│           ├── main.jsx             # React bootstrap + BrowserRouter
│           ├── App.jsx              # routes
│           ├── app/                 # layout, navigation, toasts, party mode
│           ├── components/          # shared UI (Header, Catalog, Hero, etc.)
│           ├── features/
│           │   ├── admin/           # catalog CRUD, SQL export and club monitor
│           │   ├── auth/            # Supabase auth, login/register, guard
│           │   ├── catalog/         # genre constants
│           │   ├── chat/            # expandable assistant widget
│           │   ├── home/            # home page + favorites hook
│           │   └── profile/         # profile, avatar, favorites and bookings
│           ├── hooks/               # reusable hooks
│           └── shared/              # API helpers, shared styles
├── database/
│   ├── db_engine.py                 # async engine/session, init_db()
│   ├── dumps/                       # *.sql seed files (first DB init only)
│   └── models/                      # SQLAlchemy models
│       ├── base.py
│       ├── user.py
│       ├── game.py
│       ├── service.py
│       ├── profile.py
│       ├── favorite.py
│       ├── club_presence.py
│       └── game_service.py
├── uploads/avatars/                 # runtime files on the host
├── nginx/                           # Nginx configs
├── .env.example
├── Dockerfile                       # multi-stage: fastapi/frontend/database/adminer/nginx
├── docker-compose.yml               # full stack
├── docker-compose.back.yml          # backend stack
├── Makefile
├── pyproject.toml
├── poetry.lock
├── requirements.txt
└── README.md
```
