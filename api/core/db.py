from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from src.config import Settings


_db_settings = Settings()
_db_engine = create_async_engine(
    _db_settings.db.url,
    pool_pre_ping=True,
    pool_recycle=28000,
    pool_size=15,
    max_overflow=-1,
)
SessionMaker = async_sessionmaker(_db_engine, expire_on_commit=False)


async def get_session() -> AsyncSession:
    async with SessionMaker() as session:
        yield session


async def dispose_engine() -> None:
    await _db_engine.dispose()
