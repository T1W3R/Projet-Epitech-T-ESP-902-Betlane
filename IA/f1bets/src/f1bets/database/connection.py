from sqlalchemy import create_engine, Engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from contextlib import contextmanager
from typing import Generator
from f1bets.config import DATABASE_URL

Base = declarative_base()
engine: Engine | None = None
SessionLocal = None


def get_engine() -> Engine:
    global engine
    if engine is None:
        engine = create_engine(DATABASE_URL, pool_pre_ping=True, echo=False)
    return engine


def get_session() -> sessionmaker:
    global SessionLocal
    if SessionLocal is None:
        SessionLocal = sessionmaker(
            autocommit=False, autoflush=False, bind=get_engine()
        )
    return SessionLocal


@contextmanager
def get_db() -> Generator[Session, None, None]:
    session = get_session()()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def init_db() -> None:
    engine = get_engine()
    Base.metadata.create_all(bind=engine)
