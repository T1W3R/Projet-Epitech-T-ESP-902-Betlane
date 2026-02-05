from sqlalchemy import Column, Integer, String, Float, Boolean, Date, Time, DateTime, ForeignKey, Text, BigInteger
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from f1bets.database.connection import Base


class Driver(Base):
    __tablename__ = "drivers"

    driver_id = Column(String(50), primary_key=True)
    code = Column(String(10))
    first_name = Column(String(100))
    last_name = Column(String(100))
    nationality = Column(String(50))
    date_of_birth = Column(Date)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(),
                        onupdate=func.now())


class Team(Base):
    __tablename__ = "teams"

    constructor_id = Column(String(50), primary_key=True)
    name = Column(String(100))
    nationality = Column(String(50))
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(),
                        onupdate=func.now())


class Circuit(Base):
    __tablename__ = "circuits"

    circuit_id = Column(String(50), primary_key=True)
    name = Column(String(100))
    country = Column(String(50))
    location = Column(String(100))
    latitude = Column(Float)
    longitude = Column(Float)
    altitude = Column(Integer)
    url = Column(String(255))
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(),
                        onupdate=func.now())


class Race(Base):
    __tablename__ = "races"

    race_id = Column(Integer, primary_key=True, autoincrement=True)
    season = Column(Integer, nullable=False)
    round = Column(Integer, nullable=False)
    circuit_id = Column(String(50), ForeignKey("circuits.circuit_id"))
    name = Column(String(100))
    date = Column(Date)
    time = Column(Time)
    url = Column(String(255))
    fp1_date = Column(Date)
    fp1_time = Column(Time)
    fp2_date = Column(Date)
    fp2_time = Column(Time)
    fp3_date = Column(Date)
    fp3_time = Column(Time)
    qualifying_date = Column(Date)
    qualifying_time = Column(Time)
    sprint_date = Column(Date)
    sprint_time = Column(Time)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(),
                        onupdate=func.now())


class Result(Base):
    __tablename__ = "results"

    result_id = Column(Integer, primary_key=True, autoincrement=True)
    season = Column(Integer, nullable=False)
    round = Column(Integer, nullable=False)
    race_id = Column(Integer, ForeignKey("races.race_id"))
    driver_id = Column(String(50), ForeignKey("drivers.driver_id"))
    constructor_id = Column(String(50), ForeignKey("teams.constructor_id"))
    position = Column(Integer)
    position_order = Column(Integer)
    points = Column(Float)
    laps = Column(Integer)
    grid = Column(Integer)
    fastest_lap_rank = Column(Integer)
    fastest_lap_time = Column(String(50))
    fastest_lap_lap = Column(Integer)
    status = Column(String(50))
    time_milliseconds = Column(BigInteger)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(),
                        onupdate=func.now())


class Qualifying(Base):
    __tablename__ = "qualifying"

    qualy_id = Column(Integer, primary_key=True, autoincrement=True)
    season = Column(Integer, nullable=False)
    round = Column(Integer, nullable=False)
    race_id = Column(Integer, ForeignKey("races.race_id"))
    driver_id = Column(String(50), ForeignKey("drivers.driver_id"))
    constructor_id = Column(String(50), ForeignKey("teams.constructor_id"))
    position = Column(Integer)
    q1 = Column(String(50))
    q2 = Column(String(50))
    q3 = Column(String(50))
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(),
                        onupdate=func.now())


class Weather(Base):
    __tablename__ = "weather"

    weather_id = Column(Integer, primary_key=True, autoincrement=True)
    season = Column(Integer, nullable=False)
    round = Column(Integer, nullable=False)
    air_temp_c = Column(Float)
    track_temp_c = Column(Float)
    humidity = Column(Float)
    pressure = Column(Float)
    rain_bool = Column(Boolean)
    wind_speed = Column(Float)
    wind_direction = Column(Float)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(),
                        onupdate=func.now())


class Telemetry(Base):
    __tablename__ = "telemetry"

    telemetry_id = Column(Integer, primary_key=True, autoincrement=True)
    season = Column(Integer, nullable=False)
    round = Column(Integer, nullable=False)
    driver_id = Column(String(50), ForeignKey("drivers.driver_id"))
    session_type = Column(String(20))
    lap_number = Column(Integer)
    sector_1_time = Column(Float)
    sector_2_time = Column(Float)
    sector_3_time = Column(Float)
    lap_time = Column(Float)
    speed_avg = Column(Float)
    speed_max = Column(Float)
    drs_used = Column(Boolean)
    compound = Column(String(10))
    tyre_age = Column(Integer)
    created_at = Column(DateTime, server_default=func.now())


class Prediction(Base):
    __tablename__ = "predictions"

    prediction_id = Column(Integer, primary_key=True, autoincrement=True)
    season = Column(Integer, nullable=False)
    round = Column(Integer, nullable=False)
    driver_id = Column(String(50), ForeignKey("drivers.driver_id"))
    model_type = Column(String(50))
    predicted_position = Column(Float)
    proba_podium = Column(Float)
    proba_top10 = Column(Float)
    proba_dnf = Column(Float)
    confidence_score = Column(Float)
    created_at = Column(DateTime, server_default=func.now())


class RaceNarrative(Base):
    __tablename__ = "race_narratives"

    narrative_id = Column(Integer, primary_key=True, autoincrement=True)
    season = Column(Integer, nullable=False)
    round = Column(Integer, nullable=False)
    narrative_text = Column(Text)
    model_version = Column(String(50))
    created_at = Column(DateTime, server_default=func.now())


class UserBet(Base):
    __tablename__ = "user_bets"

    bet_id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String(100))
    season = Column(Integer, nullable=False)
    round = Column(Integer, nullable=False)
    driver_id = Column(String(50), ForeignKey("drivers.driver_id"))
    bet_type = Column(String(50))
    bet_value = Column(String(50))
    odds = Column(Float)
    outcome = Column(String(50))
    result_points = Column(Float)
    created_at = Column(DateTime, server_default=func.now())
