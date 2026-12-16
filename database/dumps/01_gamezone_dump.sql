-- GameZone: локальная база данных PostgreSQL (схема + демонстрационные данные).
--
-- Файл автоматически выполняется при первом запуске контейнера `database`:
-- docker-compose.yml монтирует database/dumps в /docker-entrypoint-initdb.d.
-- Схема сформирована по SQLAlchemy-моделям проекта (database/models),
-- данные ниже — демонстрационные. Supabase используется только для авторизации;
-- доменные данные (каталог, профили, записи, посещения) хранятся здесь.
--
-- Повторное выполнение безопасно: CREATE TABLE IF NOT EXISTS, CREATE INDEX IF NOT EXISTS
-- и INSERT ... ON CONFLICT DO NOTHING.

BEGIN;

SET LOCAL search_path = public, pg_catalog;

-- ---------------------------------------------------------------------------
-- Схема
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.users (
    id SERIAL NOT NULL,
    username VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password VARCHAR(255) NOT NULL,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX IF NOT EXISTS ix_users_username ON public.users (username);
CREATE UNIQUE INDEX IF NOT EXISTS ix_users_email ON public.users (email);

CREATE TABLE IF NOT EXISTS public.games (
    id SERIAL NOT NULL,
    user_id VARCHAR(36),
    title VARCHAR(100) NOT NULL,
    genre VARCHAR(30) NOT NULL,
    price INTEGER NOT NULL,
    rating NUMERIC(3, 1) NOT NULL,
    match_format VARCHAR(20) NOT NULL,
    is_hot BOOLEAN NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT ck_games_price_non_negative CHECK (price >= 0),
    CONSTRAINT ck_games_rating_range CHECK (rating >= 0 AND rating <= 5),
    CONSTRAINT uq_games_title UNIQUE (title)
);

CREATE INDEX IF NOT EXISTS ix_games_user_id ON public.games (user_id);

CREATE TABLE IF NOT EXISTS public.services (
    id SERIAL NOT NULL,
    user_id VARCHAR(36),
    title VARCHAR(100) NOT NULL,
    icon VARCHAR(30) NOT NULL,
    description TEXT NOT NULL,
    price INTEGER NOT NULL,
    duration_min INTEGER NOT NULL,
    is_active BOOLEAN NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT ck_services_price_non_negative CHECK (price >= 0)
);

CREATE INDEX IF NOT EXISTS ix_services_user_id ON public.services (user_id);

CREATE TABLE IF NOT EXISTS public.game_services (
    id SERIAL NOT NULL,
    user_id VARCHAR(36),
    game_id INTEGER NOT NULL,
    service_id INTEGER NOT NULL,
    session_date DATE,
    session_time TIME WITHOUT TIME ZONE NOT NULL,
    room VARCHAR(100) NOT NULL,
    status VARCHAR(16) DEFAULT 'active' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT ck_game_services_status CHECK (status IN ('active', 'cancelled')),
    CONSTRAINT fk_game_services_game FOREIGN KEY (game_id)
        REFERENCES public.games (id) ON DELETE RESTRICT,
    CONSTRAINT fk_game_services_service FOREIGN KEY (service_id)
        REFERENCES public.services (id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ix_game_services_user_id ON public.game_services (user_id);
CREATE INDEX IF NOT EXISTS ix_game_services_game_id ON public.game_services (game_id);
CREATE INDEX IF NOT EXISTS ix_game_services_service_id ON public.game_services (service_id);

CREATE TABLE IF NOT EXISTS public.profiles (
    id SERIAL NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    email VARCHAR(255),
    full_name VARCHAR(100),
    phone VARCHAR(32),
    avatar_url VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    PRIMARY KEY (id)
);

CREATE UNIQUE INDEX IF NOT EXISTS ix_profiles_user_id ON public.profiles (user_id);

CREATE TABLE IF NOT EXISTS public.favorites (
    id SERIAL NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    game_id INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_favorites_user_game UNIQUE (user_id, game_id),
    CONSTRAINT fk_favorites_game FOREIGN KEY (game_id)
        REFERENCES public.games (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_favorites_user_id ON public.favorites (user_id);
CREATE INDEX IF NOT EXISTS ix_favorites_game_id ON public.favorites (game_id);

CREATE TABLE IF NOT EXISTS public.club_checkins (
    id SERIAL NOT NULL,
    seat_code VARCHAR(32) NOT NULL,
    room VARCHAR(100) NOT NULL,
    guest_name VARCHAR(100) NOT NULL,
    game_title VARCHAR(100) NOT NULL,
    started_at TIMESTAMP WITH TIME ZONE NOT NULL,
    is_present BOOLEAN DEFAULT false NOT NULL,
    user_id VARCHAR(36),
    source VARCHAR(16) DEFAULT 'generated' NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT ck_club_checkins_source CHECK (source IN ('generated', 'manual'))
);

CREATE INDEX IF NOT EXISTS ix_club_checkins_seat_code ON public.club_checkins (seat_code);

-- ---------------------------------------------------------------------------
-- Данные: публичный каталог
-- ---------------------------------------------------------------------------

INSERT INTO public.games (id, user_id, title, genre, price, rating, match_format, is_hot) VALUES
    (1, NULL, 'Dota 2', 'MOBA', 250, 4.8, '5x5', TRUE),
    (2, NULL, 'Counter-Strike 2', 'Shooter', 300, 4.9, '5x5', TRUE),
    (3, NULL, 'Minecraft', 'Sandbox', 200, 4.7, 'Кооп', FALSE),
    (4, NULL, 'Valorant', 'Shooter', 280, 4.6, '5x5', TRUE),
    (5, NULL, 'GTA V', 'Action', 350, 4.8, 'Соло', FALSE),
    (6, NULL, 'Fortnite', 'Battle Royale', 260, 4.5, 'Соло', FALSE),
    (7, NULL, 'Terraria', 'Sandbox', 180, 4.6, 'Кооп', FALSE),
    (8, NULL, 'Among Us', 'Party', 150, 4.4, '8 игроков', FALSE)
ON CONFLICT DO NOTHING;

INSERT INTO public.services (id, user_id, title, icon, description, price, duration_min, is_active) VALUES
    (1, NULL, 'ПК на час', 'monitor', 'Игровая станция с высокой частотой обновления и комфортной периферией.', 300, 60, TRUE),
    (2, NULL, 'Игровая приставка', 'gamepad', 'Сеанс на консоли с подключёнными геймпадами.', 450, 60, TRUE),
    (3, NULL, 'VR-сеанс', 'vr', 'Погружение в виртуальную реальность с трекингом движения.', 700, 30, TRUE),
    (4, NULL, 'Командная зона', 'users', 'Отдельный стол для команды с общим экраном и связью.', 1200, 120, TRUE),
    (5, NULL, 'Турнирный стол', 'trophy', 'Подготовленное место для участия в клубном турнире.', 900, 90, TRUE),
    (6, NULL, 'Кофе и закуски', 'coffee', 'Напитки и лёгкие закуски во время игровой сессии.', 250, 15, TRUE),
    (7, NULL, 'Ночной пакет', 'moon', 'Ночной тариф на игровое место с 22:00 до 06:00.', 1500, 480, FALSE)
ON CONFLICT DO NOTHING;

-- Каталожные связки: session_date NULL, поэтому это не пользовательские записи.
INSERT INTO public.game_services
    (id, user_id, game_id, service_id, session_date, session_time, room, status) VALUES
    (1, NULL, 1, 1, NULL, '18:00', 'Зона A', 'active'),
    (2, NULL, 2, 1, NULL, '19:00', 'Зона A', 'active'),
    (3, NULL, 3, 4, NULL, '20:00', 'Зона B', 'active'),
    (4, NULL, 4, 2, NULL, '18:30', 'VIP-зона', 'active'),
    (5, NULL, 5, 3, NULL, '21:00', 'VR-зона', 'active'),
    (6, NULL, 6, 5, NULL, '17:00', 'Зона C', 'active')
ON CONFLICT DO NOTHING;

-- Демонстрационные отметки для экрана мониторинга клуба.
-- Время начала задано относительно текущего времени, чтобы elapsed time был правдоподобным.
INSERT INTO public.club_checkins
    (id, seat_code, room, guest_name, game_title, started_at, is_present, user_id, source) VALUES
    (1, 'A-01', 'Зона A', 'Антон', 'Dota 2', now() - interval '42 minutes', TRUE, NULL, 'generated'),
    (2, 'A-03', 'Зона A', 'Лера', 'Counter-Strike 2', now() - interval '18 minutes', TRUE, NULL, 'generated'),
    (3, 'B-02', 'Зона B', 'Даниил', 'Minecraft', now() - interval '65 minutes', FALSE, NULL, 'generated'),
    (4, 'C-04', 'Зона C', 'Алина', 'Fortnite', now() - interval '27 minutes', FALSE, NULL, 'generated'),
    (5, 'VIP-01', 'VIP-зона', 'Роман', 'Valorant', now() - interval '85 minutes', TRUE, NULL, 'generated'),
    (6, 'VIP-02', 'VIP-зона', 'Максим', 'GTA V', now() - interval '12 minutes', FALSE, NULL, 'generated')
ON CONFLICT DO NOTHING;

-- Профили и избранное создаются через API после входа через Supabase.
-- Таблица users обслуживает прежний локальный маршрут и остаётся пустой.

SELECT setval(pg_get_serial_sequence('public.games', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.games), 1), true);
SELECT setval(pg_get_serial_sequence('public.services', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.services), 1), true);
SELECT setval(pg_get_serial_sequence('public.game_services', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.game_services), 1), true);
SELECT setval(pg_get_serial_sequence('public.club_checkins', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.club_checkins), 1), true);
SELECT setval(pg_get_serial_sequence('public.users', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.users), 1), true);
SELECT setval(pg_get_serial_sequence('public.profiles', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.profiles), 1), true);
SELECT setval(pg_get_serial_sequence('public.favorites', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.favorites), 1), true);

COMMIT;
