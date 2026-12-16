from os import getenv

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy import URL, inspect
from dotenv import load_dotenv
from .models import Base

load_dotenv()


DB_HOST = getenv("DB_HOST", "localhost")
DB_PORT = getenv("DB_PORT", "5432")
DB_NAME = getenv("DB_NAME", "mydb")
DB_USER = getenv("DB_USER", "admin")
DB_PASS = getenv("DB_PASS", "")
DB_SCHEME = getenv("DB_SCHEME", "postgresql+asyncpg")

DATABASE_URL = URL.create(
    DB_SCHEME,
    username=DB_USER,
    password=DB_PASS,  # plain (unescaped) text
    host=DB_HOST,
    port=DB_PORT,
    database=DB_NAME,
)


engine = create_async_engine(DATABASE_URL, echo=True)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

async def get_db():
    async with AsyncSessionLocal() as session:
        yield session

async def init_db():
    async with engine.begin() as conn:
        if conn.dialect.name == "postgresql":
            # Несколько процессов приложения могут запускаться одновременно.
            await conn.exec_driver_sql("SELECT pg_advisory_xact_lock(hashtext('gamezone.init_db'))")

        await conn.run_sync(Base.metadata.create_all)

        # create_all создаёт только отсутствующие таблицы. Для старой схемы
        # выполняем ALTER один раз, чтобы при каждом запуске не блокировать таблицу.
        if conn.dialect.name == "postgresql":
            for table, field, sql_type in (
                ("games", "cover_url", "VARCHAR(500)"),
                ("club_checkins", "left_at", "TIMESTAMPTZ"),
            ):
                existing = await conn.run_sync(lambda sync: inspect(sync).get_columns(table))
                if field not in {col["name"] for col in existing}:
                    await conn.exec_driver_sql(f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {field} {sql_type}")

            columns = await conn.run_sync(lambda sync: inspect(sync).get_columns("game_services"))
            if not {"session_date", "status", "created_at"} <= {col["name"] for col in columns}:
                await conn.exec_driver_sql("""
                    ALTER TABLE game_services
                        ADD COLUMN IF NOT EXISTS session_date DATE,
                        ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'active'
                            CONSTRAINT ck_game_services_status CHECK (status IN ('active', 'cancelled')),
                        ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                """)
