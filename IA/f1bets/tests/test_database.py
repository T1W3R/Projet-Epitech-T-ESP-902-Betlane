import pytest
from sqlalchemy import text
from sqlalchemy.exc import OperationalError
from f1bets.database.connection import get_db, init_db
from f1bets.database.models import Driver, Team, Race, Result

def check_db_connection():
    try:
        with get_db() as db:
            db.execute(text("SELECT 1"))
        return True
    except Exception:
        return False

DB_AVAILABLE = check_db_connection()

@pytest.mark.skipif(not DB_AVAILABLE, reason="Database not reachable")
def test_database_connection():
    with get_db() as db:
        assert db is not None


@pytest.mark.skipif(not DB_AVAILABLE, reason="Database not reachable")
def test_driver_table_exists():
    from sqlalchemy import text
    with get_db() as db:
        result = db.execute(text("SELECT COUNT(*) FROM drivers")).scalar()
        assert isinstance(result, int)


@pytest.mark.skipif(not DB_AVAILABLE, reason="Database not reachable")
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


@pytest.mark.skipif(not DB_AVAILABLE, reason="Database not reachable")
def test_race_table_exists():
    from sqlalchemy import text
    with get_db() as db:
        result = db.execute(text("SELECT COUNT(*) FROM races")).scalar()
        assert isinstance(result, int)
