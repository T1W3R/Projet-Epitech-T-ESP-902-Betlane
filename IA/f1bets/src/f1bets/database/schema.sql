CREATE TABLE IF NOT EXISTS drivers (
    driver_id VARCHAR(50) PRIMARY KEY,
    code VARCHAR(10),
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    nationality VARCHAR(50),
    date_of_birth DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS teams (
    constructor_id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100),
    nationality VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS circuits (
    circuit_id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(100),
    country VARCHAR(50),
    location VARCHAR(100),
    latitude FLOAT,
    longitude FLOAT,
    altitude INTEGER,
    url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS races (
    race_id SERIAL PRIMARY KEY,
    season INTEGER NOT NULL,
    round INTEGER NOT NULL,
    circuit_id VARCHAR(50) REFERENCES circuits(circuit_id),
    name VARCHAR(100),
    date DATE,
    time TIME,
    url VARCHAR(255),
    fp1_date DATE,
    fp1_time TIME,
    fp2_date DATE,
    fp2_time TIME,
    fp3_date DATE,
    fp3_time TIME,
    qualifying_date DATE,
    qualifying_time TIME,
    sprint_date DATE,
    sprint_time TIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(season, round)
);

CREATE INDEX idx_races_season_round ON races(season, round);

CREATE TABLE IF NOT EXISTS results (
    result_id SERIAL PRIMARY KEY,
    season INTEGER NOT NULL,
    round INTEGER NOT NULL,
    race_id INTEGER REFERENCES races(race_id),
    driver_id VARCHAR(50) REFERENCES drivers(driver_id),
    constructor_id VARCHAR(50) REFERENCES teams(constructor_id),
    position INTEGER,
    position_order INTEGER,
    points FLOAT,
    laps INTEGER,
    grid INTEGER,
    fastest_lap_rank INTEGER,
    fastest_lap_time VARCHAR(50),
    fastest_lap_lap INTEGER,
    status VARCHAR(50),
    time_milliseconds BIGINT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (season, round) REFERENCES races(season, round),
    UNIQUE(season, round, driver_id)
);

CREATE INDEX idx_results_season_round ON results(season, round);
CREATE INDEX idx_results_driver ON results(driver_id);
CREATE INDEX idx_results_constructor ON results(constructor_id);

CREATE TABLE IF NOT EXISTS qualifying (
    qualy_id SERIAL PRIMARY KEY,
    season INTEGER NOT NULL,
    round INTEGER NOT NULL,
    race_id INTEGER REFERENCES races(race_id),
    driver_id VARCHAR(50) REFERENCES drivers(driver_id),
    constructor_id VARCHAR(50) REFERENCES teams(constructor_id),
    position INTEGER,
    q1 VARCHAR(50),
    q2 VARCHAR(50),
    q3 VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (season, round) REFERENCES races(season, round),
    UNIQUE(season, round, driver_id)
);

CREATE INDEX idx_qualifying_season_round ON qualifying(season, round);
CREATE INDEX idx_qualifying_driver ON qualifying(driver_id);

CREATE TABLE IF NOT EXISTS weather (
    weather_id SERIAL PRIMARY KEY,
    season INTEGER NOT NULL,
    round INTEGER NOT NULL,
    air_temp_c FLOAT,
    track_temp_c FLOAT,
    humidity FLOAT,
    pressure FLOAT,
    rain_bool BOOLEAN,
    wind_speed FLOAT,
    wind_direction FLOAT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (season, round) REFERENCES races(season, round),
    UNIQUE(season, round)
);

CREATE INDEX idx_weather_season_round ON weather(season, round);

CREATE TABLE IF NOT EXISTS telemetry (
    telemetry_id SERIAL PRIMARY KEY,
    season INTEGER NOT NULL,
    round INTEGER NOT NULL,
    driver_id VARCHAR(50) REFERENCES drivers(driver_id),
    session_type VARCHAR(20),
    lap_number INTEGER,
    sector_1_time FLOAT,
    sector_2_time FLOAT,
    sector_3_time FLOAT,
    lap_time FLOAT,
    speed_avg FLOAT,
    speed_max FLOAT,
    drs_used BOOLEAN,
    compound VARCHAR(10),
    tyre_age INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (season, round) REFERENCES races(season, round)
);

CREATE INDEX idx_telemetry_season_round ON telemetry(season, round);
CREATE INDEX idx_telemetry_driver ON telemetry(driver_id);

CREATE TABLE IF NOT EXISTS predictions (
    prediction_id SERIAL PRIMARY KEY,
    season INTEGER NOT NULL,
    round INTEGER NOT NULL,
    driver_id VARCHAR(50) REFERENCES drivers(driver_id),
    model_type VARCHAR(50),
    predicted_position FLOAT,
    proba_podium FLOAT,
    proba_top10 FLOAT,
    proba_dnf FLOAT,
    confidence_score FLOAT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (season, round) REFERENCES races(season, round),
    UNIQUE(season, round, driver_id)
);

CREATE INDEX idx_predictions_season_round ON predictions(season, round);
CREATE INDEX idx_predictions_driver ON predictions(driver_id);

CREATE TABLE IF NOT EXISTS race_narratives (
    narrative_id SERIAL PRIMARY KEY,
    season INTEGER NOT NULL,
    round INTEGER NOT NULL,
    narrative_text TEXT,
    model_version VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (season, round) REFERENCES races(season, round),
    UNIQUE(season, round)
);

CREATE INDEX idx_narratives_season_round ON race_narratives(season, round);

CREATE TABLE IF NOT EXISTS user_bets (
    bet_id SERIAL PRIMARY KEY,
    user_id VARCHAR(100),
    season INTEGER NOT NULL,
    round INTEGER NOT NULL,
    driver_id VARCHAR(50) REFERENCES drivers(driver_id),
    bet_type VARCHAR(50),
    bet_value VARCHAR(50),
    odds FLOAT,
    outcome VARCHAR(50),
    result_points FLOAT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (season, round) REFERENCES races(season, round)
);

CREATE INDEX idx_bets_user ON user_bets(user_id);
CREATE INDEX idx_bets_season_round ON user_bets(season, round);

