FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y \
    gcc \
    g++ \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY pyproject.toml ./
RUN pip install --no-cache-dir -e ".[all]"

COPY src/ ./src/
COPY data/ ./data/
COPY models/ ./models/

ENV PYTHONPATH=/app/src
# Cohérent avec la copie WORKDIR (overridable par -e au run)
ENV F1BETS_DATA_DIR=/app/data
ENV F1BETS_MODELS_DIR=/app/models

CMD ["uvicorn", "f1bets.api.main:app", "--host", "0.0.0.0", "--port", "8000"]

