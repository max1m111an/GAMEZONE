"""Переход со схемы без внешних ключей пользователей под блокировкой init_db."""

from sqlalchemy import inspect
from sqlalchemy.schema import AddConstraint

from .models import Base


def prepare_users(conn):
    schema = inspect(conn)
    if not schema.has_table("users"):
        return
    if "user_id" not in {col["name"] for col in schema.get_columns("users")}:
        conn.exec_driver_sql("""
            ALTER TABLE users
                ADD COLUMN user_id VARCHAR(36) NOT NULL DEFAULT gen_random_uuid()::text UNIQUE,
                ALTER COLUMN username DROP NOT NULL,
                ALTER COLUMN email DROP NOT NULL,
                ALTER COLUMN password DROP NOT NULL
        """)


def migrate_links(conn):
    schema = inspect(conn)
    columns = {col["name"] for col in schema.get_columns("club_checkins")}
    if "game_id" not in columns:
        conn.exec_driver_sql("ALTER TABLE club_checkins ADD COLUMN game_id INTEGER")
        conn.exec_driver_sql("""
            UPDATE club_checkins AS c SET game_id = g.id
            FROM games AS g WHERE g.title = c.game_title
        """)
    if "marked_by" not in columns:
        conn.exec_driver_sql("ALTER TABLE club_checkins ADD COLUMN marked_by VARCHAR(36)")

    pending = []
    sources = []
    for table in Base.metadata.sorted_tables:
        existing = {
            (tuple(fk["constrained_columns"]), fk["referred_table"], tuple(fk["referred_columns"]))
            for fk in schema.get_foreign_keys(table.name)
        }
        for fk in table.foreign_key_constraints:
            col = fk.elements[0]
            target = fk.referred_table.name
            if target != "users" and table.name != "club_checkins":
                continue
            if ((col.parent.name,), target, (col.column.name,)) in existing:
                continue
            pending.append(fk)
            if target == "users":
                sources.append(f"SELECT {col.parent.name} AS user_id FROM {table.name}")

    if sources:
        # Используем только сохранённые идентификаторы, без сопоставления по имени или почте.
        union = " UNION ".join(sources)
        conn.exec_driver_sql(f"""
            INSERT INTO users (user_id)
            SELECT user_id FROM ({union}) AS ids WHERE user_id IS NOT NULL
            ON CONFLICT (user_id) DO NOTHING
        """)
    for fk in pending:
        conn.execute(AddConstraint(fk, isolate_from_table=False))
    for index in Base.metadata.tables["club_checkins"].indexes:
        index.create(conn, checkfirst=True)
