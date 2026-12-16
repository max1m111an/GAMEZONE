# =============================================================================
# Makefile для управления Docker Compose (backend / frontend)
# =============================================================================

# --- Переменные ---------------------------------------------------------------
COMPOSE_BACK   := docker-compose.back.yml

# Вызовы docker compose
DC_BACK        := docker compose -f $(COMPOSE_BACK)
DC_ALL         := docker compose

# Dependency control
ifeq ($(OS),Windows_NT)
PYTHON         ?= python
VENV_PY        := $(VENV)/Scripts/python.exe
else
PYTHON         ?= python3
VENV_PY        := $(VENV)/bin/python
endif
VENV           := .venv
FRONTEND_DIR   := apps/frontend

# --- Команды ------------------------------------------------------------------
.PHONY: help
help: ## Show available commands
	@$(PYTHON) -c "import re; lines=open('Makefile',encoding='utf-8'); ms=[re.match(r'^([a-zA-Z_-]+):.*?## (.*)$$',l) for l in lines]; [print('  {:<20} {}'.format(m.group(1),m.group(2))) for m in ms if m]"

.PHONY: ensure-env
ensure-env: ## Create .env from .env.example if missing
	@$(PYTHON) -c "import shutil, os; os.path.exists('.env') or (shutil.copyfile('.env.example','.env'), print('Created .env from .env.example'))"

# --- Backend ------------------------------------------------------------------
.PHONY: back-up
back-up: ensure-env ## Build and start backend in background
	$(DC_BACK) up --build -d

.PHONY: back-stop
back-stop: ## Stop backend containers
	$(DC_BACK) stop

.PHONY: back-down
back-down: ## Stop and remove backend containers
	$(DC_BACK) down -v

.PHONY: back-logs
back-logs: ## Show backend logs (follow mode)
	$(DC_BACK) logs -f

.PHONY: back-ps
back-ps: ## Show backend container status
	$(DC_BACK) ps

.PHONY: back-restart
back-restart: ## Restart backend
	$(DC_BACK) restart

.PHONY: back-build
back-build: ## Build backend images only (no start)
	$(DC_BACK) build

# --- Frontend (npm) -----------------------------------------------------------
.PHONY: front-install
front-install: ## Install frontend dependencies (npm ci)
	npm --prefix $(FRONTEND_DIR) ci

.PHONY: front-up
front-up: ensure-env ## Start frontend dev server (npm)
	npm --prefix $(FRONTEND_DIR) run dev

.PHONY: front-stop
front-stop: ## Stop frontend
	npm --prefix $(FRONTEND_DIR) run stop

.PHONY: front-dev
front-dev: front-up ## Alias for front-up

.PHONY: front-build
front-build: ## Build frontend (npm)
	npm --prefix $(FRONTEND_DIR) run build

.PHONY: front-preview
front-preview: ## Preview frontend production build (npm)
	npm --prefix $(FRONTEND_DIR) run preview

# --- All (Docker: backend + db + adminer + nginx + frontend image) -------------
.PHONY: up
up: ensure-env ## Build and start everything (full Docker stack)
	$(DC_ALL) up --build -d

.PHONY: upl
upl: ensure-env ## Up with logs
	$(DC_ALL) up --build

.PHONY: stop
stop: ## Stop all services
	$(DC_ALL) stop

.PHONY: down
down: ## Stop and remove everything
	$(DC_ALL) down -v

.PHONY: logs
logs: ## Show logs for all services
	$(DC_ALL) logs -f

.PHONY: ps
ps: ## Show status of all containers
	$(DC_ALL) ps

.PHONY: restart
restart: ## Restart everything
	$(DC_ALL) restart

# --- Dependency control (venv / Poetry) ---------------------------------------
.PHONY: venv
venv: ## Create the .venv virtual environment
	$(PYTHON) -m venv $(VENV)
	$(VENV_PY) -m pip install --upgrade pip

.PHONY: install-poetry
install-poetry: ## Install Poetry (pip install --user poetry)
	$(PYTHON) -m pip install --user poetry

.PHONY: poetry-env
poetry-env: venv ## Bind Poetry to the project .venv
	poetry env use $(VENV_PY)

.PHONY: deps-install
deps-install: ## Install Python dependencies with Poetry
	poetry install

.PHONY: deps-export
deps-export: ## Export locked dependencies to requirements.txt
	poetry export --without-hashes -o requirements.txt

.PHONY: deps-add
deps-add: ## Add a Python dependency (usage: make deps-add DEP=requests)
	poetry add $(DEP)

.PHONY: deps-update
deps-update: ## Update Python dependencies within version constraints
	poetry update

.PHONY: deps
deps: venv install-poetry poetry-env deps-install ## Full local setup: venv + Poetry + dependencies
	@echo "Python dependencies are ready. Run 'make deps-export' to refresh requirements.txt."
