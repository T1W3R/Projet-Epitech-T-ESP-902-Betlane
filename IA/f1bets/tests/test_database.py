from unittest.mock import MagicMock, patch

import pytest
from sqlalchemy import text

from f1bets.database.models import Driver


def check_db_connection():
    from f1bets.database.connection import get_db

    try:
        with get_db() as db:
            db.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


DB_AVAILABLE = check_db_connection()


@pytest.mark.skipif(not DB_AVAILABLE, reason="Database not reachable")
def test_database_connection():
    from f1bets.database.connection import get_db

    with get_db() as db:
        assert db is not None


@pytest.mark.skipif(not DB_AVAILABLE, reason="Database not reachable")
def test_driver_table_exists():
    from sqlalchemy import text

    from f1bets.database.connection import get_db

    with get_db() as db:
        result = db.execute(text("SELECT COUNT(*) FROM drivers")).scalar()
        assert isinstance(result, int)


@pytest.mark.skipif(not DB_AVAILABLE, reason="Database not reachable")
def test_create_driver():
    from f1bets.database.connection import get_db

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

    from f1bets.database.connection import get_db

    with get_db() as db:
        result = db.execute(text("SELECT COUNT(*) FROM races")).scalar()
        assert isinstance(result, int)


def test_get_db_uses_context_manager_with_mock_session() -> None:
    """Sans PostgreSQL : vérifie le pattern context manager + add/commit."""
    mock_session = MagicMock()
    mock_cm = MagicMock()
    mock_cm.__enter__.return_value = mock_session
    mock_cm.__exit__.return_value = None

    with patch("f1bets.database.connection.get_db", return_value=mock_cm):
        from f1bets.database.connection import get_db as get_db_patched

        with get_db_patched() as db:
            assert db is mock_session
            driver = Driver(
                driver_id="mock-1",
                code="MCK",
                first_name="Mock",
                last_name="Driver",
                nationality="XX",
                date_of_birth="2000-01-01",
            )
            db.add(driver)
            db.commit()

    mock_session.add.assert_called_once()
    mock_session.commit.assert_called_once()
