# GameZone

Web application for a gaming club: game catalog, club services, booking promo, and an admin panel.

The project is a full-stack SPA built with **FastAPI + React + PostgreSQL + Nginx**, wired for Docker Compose.

- **Frontend** — React + Vite SPA. Public pages (home, about, catalog, promo, request form) plus Supabase auth (sign in / sign up / profile).
- **Backend** — FastAPI (async SQLAlchemy + asyncpg) served by Uvicorn. Provides CRUD API for games, services, and game-service links.
- **Database** — PostgreSQL; schema is created from SQLAlchemy models on backend startup.
- **Nginx** — single entry point: proxies `/api`, `/docs`, `/openapi.json`, `/hello` to the backend and `/` to the frontend.
- **Adminer** — lightweight DB web UI.

## Table of contents

- [Quick start](#quick-start)
- [Services and ports](#services-and-ports)
- [Frontend pages](#frontend-pages)
- [API](#api)
- [Environment variables](#environment-variables)
- [Development](#development)
- [Make targets](#make-targets)
- [Project structure](#project-structure)

## Quick start

```bash
# create .env from template (also done automatically by make targets)
copy .env.example .env

# start the whole stack in Docker (build + run in background)
docker compose up --build -d

# follow logs
docker compose logs -f

# stop and remove containers (drops DB volume!)
docker compose down -v
```

Open <http://localhost> — the GameZone app is served through Nginx and talks to the API at `/api`.

### Frontend via npm (local dev)

```bash
make front-install   # npm ci
make front-up        # Vite dev server on http://localhost:3000
```

The Vite dev server proxies `/api`, `/docs`, `/openapi.json`, `/hello` to `http://localhost:8080` (see `apps/frontend/vite.config.js`). Start the backend separately (`make back-up` or local uvicorn).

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
| <http://localhost:3000/>        | Frontend container directly                                           |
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
| `/profile`   | authenticated  | Profile: update name/phone and email (Supabase)                  |
| `/admin`     | authenticated  | Admin panel: CRUD for games/services/game-service links + SQL dump export |

Main navigation shows "Администрирование" only for authenticated users. The header shows account actions ("Войти"/"Регистрация" or "Личный кабинет"/"Выйти").

## API

| Method | Path                        | Auth | Description                                  |
| ------ | --------------------------- | ---- | -------------------------------------------- |
| `GET`  | `/hello`                    | no   | Health check, returns `{"status":200,...}`   |
| `GET`  | `/api/games`                | no   | List games                                   |
| `GET`  | `/api/games/{id}`           | no   | Get one game                                 |
| `POST` | `/api/games`                | yes  | Create a game                                |
| `PUT`  | `/api/games/{id}`           | yes  | Update own game                              |
| `DELETE` | `/api/games/{id}`         | yes  | Delete own game                              |
| `GET`  | `/api/services`             | no   | List club services                           |
| `GET`  | `/api/services/{id}`        | no   | Get one service                              |
| `POST` | `/api/services`             | yes  | Create a service                             |
| `PUT`  | `/api/services/{id}`        | yes  | Update own service                           |
| `DELETE` | `/api/services/{id}`      | yes  | Delete own service                           |
| `GET`  | `/api/game-services`        | no   | List game-service links (includes `game_title`/`service_title`) |
| `GET`  | `/api/game-services/{id}`   | no   | Get one link                                 |
| `POST` | `/api/game-services`        | yes  | Create a link                                |
| `PUT`  | `/api/game-services/{id}`   | yes  | Update own link                              |
| `DELETE` | `/api/game-services/{id}` | yes  | Delete own link                              |
| `POST` | `/api/v1/users`             | no   | Create a local DB user (`username`, `email`, `password`) |

The same CRUD endpoints are also available under `/api/v1/games`, `/api/v1/services`, and `/api/v1/game-services`. The frontend uses the unversioned `/api/...` paths.

Reads are public. Writes require a Supabase access token in the `Authorization` header (`Bearer <token>`). The backend verifies the token via Supabase Auth and stores the Supabase user id in `user_id`. Only the owner can update/delete a row; rows with `user_id = NULL` are read-only.

Errors are returned as `{"error": "..."}`. Successful create returns `201`.

Example (local user record):

```bash
curl -X POST http://localhost/api/v1/users \
  -H "Content-Type: application/json" \
  -d '{"username":"john","email":"john@example.com","password":"secret"}'
```

Example (authenticated write; token from browser Supabase session):

```bash
curl -X POST http://localhost/api/games \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <supabase-access-token>" \
  -d '{"title":"Dota 2","genre":"moba","price":300,"rating":4.7,"match_format":"5x5","is_hot":true}'
```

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
| `APP_PORT`      | `8080`               | fastapi           | Uvicorn port                                            |
| `ADMINER_PORT`  | `8081`               | adminer           | Adminer host port                                       |
| `FRONTEND_PORT` | `3000`               | frontend          | Frontend container host port                            |

`DB_HOST`/`DB_PORT` are overridden in compose files so containers reach the DB by service name; `.env` values are convenient for local non-Docker runs.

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

Auth/profile pages use Supabase. Without valid Supabase credentials, sign-in/sign-up/profile actions will fail with a configuration or auth error.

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
make back-down     # stop backend stack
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
│           │   ├── admin/           # admin CRUD pages + SQL dump export
│           │   ├── auth/            # Supabase auth, login/register, guard
│           │   ├── catalog/         # genre constants
│           │   ├── home/            # home page + favorites hook
│           │   └── profile/         # profile page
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
│       └── game_service.py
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
