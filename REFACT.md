# REFACT.md — план доработок GameZone

Документ разбивает запрошенные изменения на логические коммиты. Каждый коммит описан так, чтобы его можно было реализовывать отдельно (снизу вверх: данные → API → UI), без смешивания несвязанных задач.

## Уточнённые решения

1. **Пользовательская запись хранится в `game_services` (таблица не переименовывается).**
   - Отдельную таблицу `bookings` не создаём.
   - Текущая таблица `game_services` расширяется под функционал записей: дата/время, статус, время создания, владелец записи.
   - Существующий CRUD `/api/game-services` сохраняем (админка продолжает работать).
   - Для пользовательского сценария «записаться / мои записи / отменить» добавляем отдельные endpoints (например `/api/bookings`), но они работают с той же моделью/таблицей `game_services`.

2. **`profiles` — отдельная локальная таблица в PostgreSQL.**
   - Supabase остаётся только auth (пользователи/сессии).
   - Профиль приложения (имя, телефон, avatar_url, служебные поля) хранится локально в `profiles`.
   - `profiles.user_id` = Supabase user id из проверенного токена.

## Контекст проекта (текущее состояние)

- Frontend: React + Vite (`apps/frontend`), роутинг в `apps/frontend/src/App.jsx`.
- Backend: FastAPI + async SQLAlchemy (`apps/backend`), точка входа `apps/backend/main.py`.
- БД: PostgreSQL, схема создаётся через `Base.metadata.create_all()` в `database/db_engine.py`.
- Auth: Supabase (`apps/frontend/src/features/auth/*`, `apps/backend/api/v1/deps.py` проверяет Bearer token через Supabase Auth API).
- Профиль уже есть: `apps/frontend/src/features/profile/ProfilePage.jsx` меняет имя/телефон/email через Supabase (`updateUser`).
- Избранное уже есть, но только в браузере: `apps/frontend/src/features/home/useFavorites.js` хранит список в `localStorage` (`gamezone-favorites`).
- Админка уже есть: `apps/frontend/src/features/admin/*`, CRUD для `games`, `services`, `game_services`.
- `game_services` сейчас: `id`, `user_id`, `game_id`, `service_id`, `session_time`, `room` (`database/models/game_service.py`).

## Зафиксированные архитектурные решения

1. **Supabase = только авторизация пользователей.**
   - В Supabase остаются только auth-пользователи/сессии.
   - Не создавать в Supabase таблицы доменных данных (профили, избранное, записи, присутствие, мониторинг).
   - Имя/телефон можно продолжать синхронизировать в Supabase `user_metadata` для совместимости, но **источник истины для профиля приложения** — локальная PostgreSQL (`profiles`).

2. **Локальная PostgreSQL = источник истины для данных приложения.**
   - Игры, услуги, записи (`game_services`), профили, избранное, данные мониторинга клуба хранятся в локальной PostgreSQL.
   - Новые таблицы — SQLAlchemy-модели в `database/models/`, схема создаётся через существующий `init_db()`.

3. **Идентификатор пользователя — Supabase user id.**
   - Во всех пользовательских таблицах владелец хранится как `user_id` (`String(36)`, UUID Supabase).
   - Backend получает `user_id` только из проверенного токена (`get_current_user_id`), никогда из тела запроса.

4. **Авторизация доступа.**
   - Публичные read-эндпоинты только там, где это реально нужно каталогу.
   - Профиль/избранное/мои записи — только авторизованный пользователь и только свои данные.
   - Админские операции мониторинга доступны авторизованному пользователю (в текущем проекте отдельной роли нет; проверку роли позже можно добавить в одном месте).

5. **Не ломать существующий CRUD.**
   - Существующие маршруты `/api/games`, `/api/services`, `/api/game-services` и их `/api/v1/*` алиасы должны продолжить работать.
   - Текущая админка таблиц не удаляется; мониторинг клуба добавляется отдельной вкладкой/секцией.

6. **UI/стиль.**
   - Не использовать `localStorage` для новых бизнес-данных профиля.
   - Следовать существующему стилю GameZone.
   - Не добавлять «ИИ-комментарии» в интерфейс.

---

## Commit 1 — `feat(db): extend game_services and add profiles/favorites/club presence schema`

### Цель
Подготовить локальную PostgreSQL-схему для полноценного профиля пользователя, избранного, пользовательских записей и мониторинга клуба.

### Задачи
1. Расширить `GameServiceModel`/таблицу `game_services` под записи.
2. Добавить модель `profiles`.
3. Добавить модель `favorites`.
4. Добавить модель(и) для мониторинга присутствия в клубе.
5. Зарегистрировать новые модели в `database/models/__init__.py`.

### Файлы
- Изменить: `database/models/game_service.py`
- Создать: `database/models/profile.py`
- Создать: `database/models/favorite.py`
- Создать: `database/models/club_presence.py` (или эквивалент)
- Изменить: `database/models/__init__.py`

### Предлагаемая схема

#### `profiles` (`ProfileModel`)
Локальный профиль пользователя (источник истины для личного кабинета).

- `id: int` PK.
- `user_id: str` — Supabase user id, `unique`, `index`, not null.
- `email: str | None` — копия email для отображения (не источник auth).
- `full_name: str | None` (max 100).
- `phone: str | None` (max 32).
- `avatar_url: str | None` (max 500) — URL локального файла (`/uploads/avatars/...`).
- `created_at: datetime` (server default now).
- `updated_at: datetime` (server default now, onupdate now).

#### `favorites` (`FavoriteModel`)
Избранные игры пользователя.

- `id: int` PK.
- `user_id: str`, index, not null.
- `game_id: int` FK -> `games.id` (`ondelete="CASCADE"`), index.
- `created_at: datetime`.
- `UniqueConstraint("user_id", "game_id")`.

#### `game_services` (`GameServiceModel`) — расширение существующей таблицы
Таблица используется и для админских связок, и для пользовательских записей.

Существующие поля оставить:
- `id`, `user_id`, `game_id`, `service_id`, `session_time`, `room`, связи `game/service`.

Добавить:
- `session_date: date | None` — дата записи (nullable для обратной совместимости со старыми строками).
- `status: str` not null, default `"active"` (`active`, `cancelled`; при желании позже `completed`).
- `created_at: datetime` not null, server default now.
- опционально `updated_at: datetime`.

Поведение:
- Пользовательская запись = строка `game_services`, созданная пользователем (`user_id` = его Supabase id), `status="active"`.
- Отмена записи = смена `status` на `cancelled` (не физическое удаление, чтобы историю было видно; физическое удаление оставить для админского CRUD при необходимости).

#### `club_presence` / мониторинг
Данные для real-time экрана клуба: кто сидит, где, во что играет, сколько времени, пришёл ли.

Рекомендуемая модель (одна таблица, простая):

`club_checkins` (`ClubCheckinModel`):
- `id: int` PK.
- `seat_code: str`, index, not null (`A-01`, `VIP-02` и т.п.).
- `room: str`, not null.
- `guest_name: str`, not null.
- `game_title: str`, not null.
- `started_at: datetime`, not null.
- `is_present: bool`, not null, default false.
- `user_id: str | None` — если запись связана с реальным пользователем.
- `source: str`, not null, default `"generated"` (`generated` / `manual`).
- `updated_at: datetime`.

Допустима альтернатива из двух таблиц (`club_seats` + `club_checkins`), если так удобнее. Главное — локальная PostgreSQL и возможность хранить отметку «пришёл».

### Критерии приёмки
- `python -m compileall database` проходит.
- Новые таблицы создаются при старте backend.
- Модель `GameServiceModel` содержит новые поля.
- Существующие данные `games/services/game_services` не теряются при корректной миграции.

---

## Commit 2 — `feat(api): add profile, favorites, bookings and club monitor endpoints`

### Цель
Дать фронтенду API для личного кабинета и мониторинга клуба.

### Задачи
1. Добавить Pydantic-схемы.
2. Добавить API профиля.
3. Добавить API избранного.
4. Добавить API пользовательских записей поверх `game_services`.
5. Добавить API мониторинга клуба.
6. Подключить роутеры в `apps/backend/api/v1/__init__.py`.

### Файлы
- Создать: `apps/backend/schemas/profile.py`
- Создать: `apps/backend/schemas/favorite.py`
- Создать: `apps/backend/schemas/booking.py` (схемы для записей; моделью остаётся `GameServiceModel`)
- Создать: `apps/backend/schemas/club.py`
- Создать: `apps/backend/api/v1/profile.py`
- Создать: `apps/backend/api/v1/favorites.py`
- Создать: `apps/backend/api/v1/bookings.py` (работает с таблицей `game_services`)
- Создать: `apps/backend/api/v1/club.py`
- Изменить: `apps/backend/api/v1/__init__.py`
- Изменить: `apps/backend/schemas/game_service.py` (добавить новые поля в read/payload при необходимости)
- Изменить: `apps/backend/api/v1/game_services.py` / `crud.py` только если нужно поддержать новые поля без поломки старого CRUD
- Изменить: `apps/backend/main.py` (mount для `/uploads`, если реализована загрузка аватара)

### Эндпоинты

#### Профиль (auth required)
- `GET /api/profile` — вернуть профиль текущего пользователя; если записи нет, создать базовую по `user_id`.
- `PUT /api/profile` — обновить `full_name`, `phone` (и опционально копию `email`).
- `POST /api/profile/avatar` — загрузка фото (`multipart/form-data`).
  - Принимать только `image/jpeg`, `image/png`, `image/webp`.
  - Ограничить размер (2–5 MB).
  - Сохранять в `uploads/avatars/`.
  - Возвращать `avatar_url`.
  - Раздавать через `app.mount("/uploads", StaticFiles(...))`.

#### Избранное (auth required)
- `GET /api/favorites` — избранные игры текущего пользователя (с данными игры).
- `POST /api/favorites` — добавить (`game_id`).
- `DELETE /api/favorites/{game_id}` — убрать.
- Опционально `POST /api/favorites/sync` — миграция старых localStorage избранных.

#### Записи / бронирование (auth required, та же таблица `game_services`)
- `GET /api/bookings/my` — мои записи текущего пользователя (`game_services` где `user_id = current_user`), с `game_title`/`service_title`.
- `POST /api/bookings` — создать запись в `game_services`.
  - Тело: `game_id`, `service_id`, `session_date` (если добавляем), `session_time`, `room`.
  - Проверить существование game/service.
  - `user_id` брать из токена.
  - `status="active"`.
- `PATCH /api/bookings/{id}/cancel` — отменить свою запись (`status="cancelled"`).

Примечание: существующий `POST /api/game-services` можно оставить как админский/общий CRUD; профиль использует `/api/bookings` для понятного пользовательского сценария.

#### Мониторинг клуба
- `GET /api/club/monitor` — текущее состояние клуба.
  - Поля: `seat_code`, `room`, `guest_name`, `game_title`, `started_at`, `elapsed_minutes`, `is_present`.
  - Если данных нет — сгенерировать реалистичный набор и сохранить/кешировать на короткое окно, чтобы polling не прыгал.
- `POST /api/club/monitor/{id}/checkin` — отметить «пришёл/на месте».
  - Сохранять в локальной PostgreSQL.

### Реализация real-time
- Supabase Realtime не использовать.
- Основной вариант: polling раз в 5 секунд.
- SSE — опционально, только с fallback на polling.

### Критерии приёмки
- Новые роуты видны в `/docs`.
- Неавторизованный запрос к profile/favorites/bookings возвращает 401 (`{"error": "..."}`).
- Пользователь видит/меняет только свои записи и избранное.
- Загрузка аватара отклоняет не-image и слишком большой файл.
- `GET /api/club/monitor` всегда возвращает валидные данные.

---

## Commit 3 — `feat(frontend): turn profile into full user cabinet with avatar, favorites and bookings`

### Цель
Сделать `/profile` полноценным личным кабинетом обычного пользователя.

### UX-секции страницы `/profile`

1. **Шапка профиля**
   - Аватар, имя, email, телефон.
   - Загрузка/смена фото.

2. **Персональные данные** (уже есть)
   - Сохранить текущую форму имени/телефона и смену email.
   - Синхронизировать name/phone в локальный профиль через `PUT /api/profile`.
   - При загрузке подставлять данные из локального API; fallback на Supabase metadata.

3. **Избранное**
   - Список избранных игр из `/api/favorites`.
   - Удаление из избранного.
   - Миграция старого `localStorage` (`gamezone-favorites`) в БД один раз после входа.

4. **Мои записи**
   - Форма записи: игра, услуга, дата (если добавлена), время, зона.
   - Справочники из `GET /api/games` и `GET /api/services`.
   - Создание через `POST /api/bookings` (записывает в `game_services`).
   - Список «Мои записи» из `GET /api/bookings/my` со статусом и отменой.

### Файлы
- Изменить: `apps/frontend/src/features/profile/ProfilePage.jsx`
- Изменить: `apps/frontend/src/features/profile/profile.css`
- Изменить: `apps/frontend/src/features/home/useFavorites.js`
- Изменить: `apps/frontend/src/features/home/HomePage.jsx` (тот же источник избранного)
- При необходимости создать: `apps/frontend/src/features/profile/useProfile.js`
- При необходимости создать: `apps/frontend/src/features/profile/useBookings.js`

### Технические детали
- Для избранного использовать стабильный `game_id`.
- Визуально избранное на главной не ломать.
- После создания/отмены записи обновлять список и показывать статус/toast.

### Критерии приёмки
- Авторизованный пользователь видит профиль, фото, избранное, свои записи.
- Аватар загружается и отображается после перезагрузки.
- Имя/телефон/email сохраняются; профиль хранится в локальной БД.
- Игра добавляется в избранное на главной и видна в профиле.
- Запись создаётся из профиля и видна в «Мои записи».
- `/profile` без auth редиректит на `/login`.

---

## Commit 4 — `feat(admin): add real-time club monitor tab`

### Цель
Добавить в администрирование экран наблюдения за клубом в реальном времени.

### UX
В `/admin` добавить вкладку **«Мониторинг»**.

Показывать:
- место/зона;
- кто сидит;
- во что играет;
- сколько времени сидит;
- статус «пришёл / не отмечен»;
- кнопку отметки;
- время последнего обновления.

Обновление без перезагрузки страницы (polling 3–5 секунд).

### Файлы
- Изменить: `apps/frontend/src/features/admin/AdminPage.jsx`
- Создать: `apps/frontend/src/features/admin/ClubMonitor.jsx`
- Изменить: `apps/frontend/src/features/admin/admin.css`
- При необходимости изменить: `apps/frontend/src/shared/api/useResource.js`

### Источник данных
- Backend endpoint `GET /api/club/monitor`.
- Отметка прихода: `POST /api/club/monitor/{id}/checkin`.
- При отсутствии данных backend генерирует реалистичные записи (зоны A/B/C/VIP, игры из `games`, гостевые имена, started_at 5–180 минут назад).
- Генерация не должна хаотично менять всё на каждом poll.

### Критерии приёмки
- В админке есть «Мониторинг».
- Видны занятые места, игра, elapsed time, статус прихода.
- Автообновление работает.
- Отметка «пришёл» сохраняется после refresh/poll.

---

## Commit 5 — `docs: update README and env notes for GameZone profile/monitoring`

### Цель
Синхронизировать документацию с новой архитектурой и функционалом.

### Файлы
- Изменить: `README.md`
- Изменить: `.env.example` (только если появятся новые переменные)
- Изменить: `docker-compose.yml` / `Dockerfile` при необходимости (volume для `uploads`)

### Что обновить
- Supabase используется только для auth; доменные данные — в локальной PostgreSQL.
- Описать `/profile`: данные, аватар, избранное, записи.
- Описать мониторинг клуба в `/admin`.
- Добавить новые API endpoints.
- Описать хранение аватаров/uploads.

### Критерии приёмки
- README соответствует фактическим маршрутам и API.
- Нет утверждений, что Supabase хранит доменные таблицы приложения.

---

## Порядок реализации и проверки

1. Commit 1 → схема/модель, `compileall`.
2. Commit 2 → API + smoke tests.
3. Commit 3 → профиль/избранное/записи, ручная проверка UI.
4. Commit 4 → мониторинг, ручная проверка polling.
5. Commit 5 → документация.

Команды проверки:

```powershell
python -m compileall apps/backend database
cd apps/frontend
npm run build
docker compose up --build -d
```

Ручные сценарии:
- Регистрация/вход через Supabase.
- `/profile`: изменить имя/телефон/почту, загрузить фото.
- Добавить игру в избранное на главной, увидеть в профиле.
- Создать запись из профиля, увидеть в «Мои записи», отменить.
- `/admin` → «Мониторинг»: проверить автообновление и отметку «пришёл».

## Вне scope

- Полноценная RBAC-система ролей.
- Перенос auth с Supabase на локальную БД.
- Платёжная система.
- SVG-карта зала (достаточно карточного/табличного мониторинга).
