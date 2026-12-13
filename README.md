# fastapi_react_service

Template repository for a full-stack service: **FastAPI + React + PostgreSQL + Nginx**, fully wired for Docker Compose.

- **Backend** — FastAPI (async SQLAlchemy + asyncpg) served by Uvicorn.
- **Frontend** — React (built with Vite) served as static files by Nginx.
- **Database** — PostgreSQL with automatic schema creation on startup.
- **Nginx** — single entry point: proxies `/api`, `/docs`, `/openapi.json` to the backend and `/` to the frontend.
- **Adminer** — lightweight DB web UI.

---

## Table of contents

- [Quick start](#quick-start)
- [Services and ports](#services-and-ports)
- [API](#api)
- [Environment variables](#environment-variables)
- [Development](#development)
- [Make targets](#make-targets)
- [Project structure](#project-structure)

---

## Quick start

``bash
# start the whole stack in Docker (build + run in background)
docker compose up --build -d

# follow logs
docker compose logs -f

# stop and remove containers (drops DB volume!)
docker compose down -v
``

Open <http://localhost> — the React app is served through Nginx and talks to the API at /api.

### Frontend via npm (local dev)

``bash
# install dependencies
make front-install

# start Vite dev server (http://localhost:3000)
make front-up
``

The Vite dev server proxies `/api`, `/docs`, `/openapi.json`, `/hello` to `http://localhost:8080` (see `apps/frontend/vite.config.js`). Start the backend separately (e.g. `make back-up` or local uvicorn).
## Services and ports

| Service    | Container  | Image / build stage    | Host port             | Description                                  |
| ---------- | ---------- | ---------------------- | --------------------- | -------------------------------------------- |
| `nginx`    | `nginx`    | `Dockerfile` → `nginx` | `80`                  | Entry point: static frontend + API reverse proxy |
| `frontend` | `frontend` | `Dockerfile` → `frontend` | `${FRONTEND_PORT:-3000}` → 80 | React build served by Nginx          |
| `fastapi`  | `fastapi`  | `Dockerfile` → `fastapi`  | `${APP_PORT:-8080}`   | Uvicorn running `apps/backend/main.py`        |
| `database` | `database` | `Dockerfile` → `database` | `${DB_PORT:-5432}`  | PostgreSQL, schema created from SQLAlchemy models |
| `adminer`  | `adminer`  | `Dockerfile` → `adminer`  | `${ADMINER_PORT:-8081}` | Database web UI                           |

Useful URLs:

| URL                              | What it is                     |
| -------------------------------- | ------------------------------ |
| <http://localhost/>              | React application (via Nginx)  |
| <http://localhost/docs>          | Swagger UI                     |
| <http://localhost/redoc>         | ReDoc                          |
| <http://localhost/openapi.json>  | OpenAPI schema                 |
| <http://localhost:8081/>         | Adminer (system: `PostgreSQL`, server: `database`, user: `admin`, db: `mydb`) |
| <http://localhost:3000/>         | Frontend container directly    |

Compose profiles are split into separate files:

| File                      | Starts                                    |
| ------------------------- | ----------------------------------------- |
| `docker-compose.yml`      | everything (default, full Docker stack)   |
| `docker-compose.back.yml` | backend + database + adminer + nginx      |

Frontend for local development is run via npm (`make front-up` / `npm run dev` in `apps/frontend`), not via a separate Docker Compose file.

---

## API

| Method | Path                        | Auth | Description                                  |
| ------ | --------------------------- | ---- | -------------------------------------------- |
| `GET`  | `/hello`                    | —    | Health check, returns `{"status":200,...}`   |
| `GET`  | `/api/games`                | —    | List games (catalog)                         |
| `GET`  | `/api/games/{id}`           | —    | One game                                     |
| `POST` | `/api/games`                | yes  | Create a game                                |
| `PUT`  | `/api/games/{id}`           | yes  | Update own game                              |
| `DELETE` | `/api/games/{id}`         | yes  | Delete own game                              |
| `GET`  | `/api/services`             | —    | List club services                           |
| `POST` | `/api/services`             | yes  | Create a service                             |
| `PUT`  | `/api/services/{id}`        | yes  | Update own service                           |
| `DELETE` | `/api/services/{id}`      | yes  | Delete own service                           |
| `GET`  | `/api/game-services`        | —    | List game↔service links (with `game_title`/`service_title`) |
| `POST` | `/api/game-services`        | yes  | Create a link                                |
| `PUT`  | `/api/game-services/{id}`   | yes  | Update own link                              |
| `DELETE` | `/api/game-services/{id}` | yes  | Delete own link                              |
| `POST` | `/api/v1/users`             | —    | Create a local user (`username`, `email`, `password`) |

The same CRUD endpoints are also available under `/api/v1/games`, `/api/v1/services`
and `/api/v1/game-services`. The frontend uses the unversioned `/api/...` paths.

Reads are public. Writes require a Supabase access token in the `Authorization`
header (`Bearer <token>`); the backend verifies it against Supabase Auth and
stores the returned user id in `user_id`. Only the owner can update/delete a row;
rows with `user_id = NULL` are read-only.

Successful create returns `201`; errors use `{"error": "..."}` (the frontend
shows this text).

Example (registration through the frontend uses Supabase directly):

```bash
curl -X POST http://localhost/api/v1/users \
  -H "Content-Type: application/json" \
  -d '{"username":"john","email":"john@example.com","password":"secret"}'
```

Example of an authenticated write (token taken from the browser session):

```bash
curl -X POST http://localhost/api/games \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <supabase-access-token>" \
  -d '{"title":"Dota 2","genre":"moba","price":300,"rating":4.7,"match_format":"5x5","is_hot":true}'
```

---

## Environment variables

All variables live in `.env` (see `.env.example`).

> Save `.env` and `.env.example` as UTF-8 **without BOM**. Docker Compose 2.38 fails
> on a BOM with `failed to execute bake: read |0: file already closed`. As a
> temporary workaround you can set `COMPOSE_BAKE=false` before running Compose
> (PowerShell: `$env:COMPOSE_BAKE="false"`).

| Variable               | Default              | Used by            | Description                              |
| ---------------------- | -------------------- | ------------------ | ---------------------------------------- |
| `DB_HOST`              | `localhost`          | backend            | DB host (set to `database` inside Docker) |
| `DB_PORT`              | `5432`               | backend, database  | DB port (container port is always `5432`) |
| `DB_NAME`              | `mydb`               | backend, database  | Database name                            |
| `DB_USER`              | `admin`              | backend, database  | Database user                            |
| `DB_PASS`              | `pass`               | backend, database  | Database password                        |
| `DB_SCHEME`            | `postgresql+asyncpg` | backend            | SQLAlchemy async driver                  |
| `SUPABASE_URL`         | —                    | frontend, backend  | Supabase project URL (auth + token check) |
| `SUPABASE_KEY`         | —                    | frontend, backend  | Supabase publishable/anon key (never `service_role`) |
| `APP_PORT`             | `8080`               | fastapi            | Uvicorn port (build arg)                 |
| `ADMINER_PORT`         | `8081`               | adminer            | Adminer host port                        |
| `FRONTEND_PORT`        | `3000`               | frontend           | Frontend host port                       |

> `DB_HOST`/`DB_PORT` are overridden in `docker-compose.yml` so containers always reach the DB by its service name, while the values from `.env` are used for local (non-Docker) runs.

---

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

Vite читает `.env` из корня репозитория (настроено через `envDir` в `apps/frontend/vite.config.js`), поэтому те же `SUPABASE_URL` и `SUPABASE_KEY`, что и для backend, используются и фронтендом.

Кнопки «Войти»/«Регистрация» в шапке и страницы `/login`, `/register` используют Supabase. Если в корневом `.env` нет `SUPABASE_URL` и `SUPABASE_KEY`, вход и регистрация работать не будут (страницы покажут ошибку конфигурации). Используйте публичный (publishable/anon) ключ, не `service_role`.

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

---

## Make targets

```bash
# Docker Compose
make help          # list all targets
make up            # build + start everything (full Docker stack)
make down          # stop and remove everything (drops volumes)
make logs          # follow logs of all services
make ps            # container status
make restart       # restart all services
make back-up       # backend stack only (docker-compose.back.yml)
make back-down     # stop backend stack
make back-logs     # follow backend logs

# Frontend (npm)
make front-install # install frontend dependencies (npm ci)
make front-up      # start frontend dev server (npm run dev)
make front-dev     # alias for front-up
make front-build   # build frontend (npm run build)
make front-preview # preview production build (npm run preview)

# Dependency control
make venv          # create the .venv virtual environment
make install-poetry # install Poetry (pip install --user poetry)
make poetry-env    # bind Poetry to the project .venv
make deps          # full setup: venv + Poetry + dependencies
make deps-install  # poetry install
make deps-export   # export locked deps to requirements.txt
make deps-add      # add a dependency: make deps-add DEP=requests
make deps-update   # update deps within version constraints
```

---

## Project structure

```text
fastapi_react_service/
├── apps/
│   ├── backend/                     # FastAPI application
│   │   ├── main.py                  # app entry point: FastAPI app, lifespan (init_db), /hello
│   │   ├── api/
│   │   │   └── v1/
│   │   │       ├── __init__.py      # api_router with /api/v1 prefix
│   │   │       └── user.py          # POST /users endpoint (create user)
│   │   └── schemas/
│   │       └── user.py              # Pydantic request/response models
│   └── frontend/                    # React + Vite application
│       ├── index.html               # SPA entry, mounts /src/main.jsx
│       ├── package.json             # npm scripts and dependencies
│       ├── package-lock.json        # locked dependency tree (used by `npm ci`)
│       ├── vite.config.js           # Vite config, dev proxy to the backend
│       └── src/
│           ├── main.jsx             # React bootstrap (createRoot)
│           ├── App.jsx              # UI: backend status, "add user" form
│           └── index.css            # styles
├── database/                        # DB layer, imported by the backend as `database`
│   ├── __init__.py                  # re-exports engine / get_db / init_db / models
│   ├── db_engine.py                 # async engine, session factory, init_db (create_all)
│   ├── dumps/                       # *.sql seed files (executed on first DB init)
│   └── models/
│       ├── base.py                  # DeclarativeBase and int_pk type alias
│       └── user.py                  # UserModel (users table)
├── nginx/                           # Nginx configs
│   ├── nginx.conf                   # main config, mounted into the nginx container
│   ├── nginx.back.conf              # backend-only profile (proxies to `fastapi`)
│   └── nginx.front.conf             # frontend-only profile (proxies to `frontend`)
├── .dockerignore                    # files excluded from the Docker build context
├── .env                             # runtime configuration (not committed)
├── .env.example                     # template for `.env`
├── Dockerfile                       # multi-stage: fastapi / frontend / database / adminer / nginx
├── docker-compose.yml               # full stack (5 services)
├── docker-compose.back.yml          # backend-only stack
├── Makefile                         # shortcuts for Docker Compose workflows
├── pyproject.toml                   # Poetry project and dependencies
├── poetry.lock                      # locked Python dependencies
├── requirements.txt                 # exported deps, installed in the Docker image
└── README.md                        # this file
```
