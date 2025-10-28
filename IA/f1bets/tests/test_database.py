import pytest
from f1bets.database.connection import get_db, init_db
from f1bets.database.models import Driver, Team, Race, Result


def test_database_connection():
    with get_db() as db:
        assert db is not None


def test_driver_table_exists():
    from sqlalchemy import text
    with get_db() as db:
        result = db.execute(text("SELECT COUNT(*) FROM drivers")).scalar()
        assert isinstance(result, int)


def test_create_driver():
    with get_db() as db:
        driver = Driver(
            driver_id="999",
            code="TST",
            first_name="Test",
            last_name="Driver",
            nationality="Test",
            date_of_birth="1990-01-01"
        )
        db.add(driver)
        db.commit()

        retrieved = db.query(Driver).filter(Driver.driver_id == "999").first()
        assert retrieved is not None
        assert retrieved.code == "TST"

        db.delete(retrieved)
        db.commit()


def test_race_table_exists():
    from sqlalchemy import text
    with get_db() as db:
        result = db.execute(text("SELECT COUNT(*) FROM races")).scalar()
        assert isinstance(result, int)
