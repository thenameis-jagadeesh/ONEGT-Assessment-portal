"""
Database connection pool and schema initialization for the Assessment Portal.
"""
import os
import psycopg2
from psycopg2 import pool as pg_pool
from dotenv import load_dotenv

# Load .env.local from the project root
env_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env.local")
load_dotenv(env_path)

DATABASE_URL = os.getenv("DATABASE_URL", "")

# Strip Prisma-specific ?schema= param and use it as search_path
_schema_name: str | None = None
_clean_url = DATABASE_URL
if "?schema=" in DATABASE_URL:
    from urllib.parse import urlparse, parse_qs, urlencode, urlunparse
    _parsed = urlparse(DATABASE_URL)
    _qs = parse_qs(_parsed.query)
    _schema_name = _qs.pop("schema", [None])[0]
    _new_query = urlencode(_qs, doseq=True)
    _clean_url = urlunparse(_parsed._replace(query=_new_query))

# Connection pool (min 2, max 20 connections)
_pool: pg_pool.ThreadedConnectionPool | None = None


def get_pool() -> pg_pool.ThreadedConnectionPool:
    global _pool
    if _pool is None or _pool.closed:
        kwargs = {}
        if _schema_name:
            kwargs["options"] = f"-c search_path={_schema_name},public"
        _pool = pg_pool.ThreadedConnectionPool(2, 20, _clean_url, **kwargs)
    return _pool


def get_conn():
    """Get a connection from the pool."""
    return get_pool().getconn()


def put_conn(conn):
    """Return a connection to the pool."""
    get_pool().putconn(conn)


def init_db():
    """Run schema.sql to create tables if they don't exist."""
    schema_path = os.path.join(
        os.path.dirname(os.path.dirname(__file__)), "lib", "schema.sql"
    )
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            with open(schema_path, "r") as f:
                cur.execute(f.read())
        conn.commit()
        print("✅  Database schema initialized")
    except Exception as e:
        conn.rollback()
        print(f"❌  Schema init error: {e}")
    finally:
        put_conn(conn)
