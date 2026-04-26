FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y \
    gcc \
    g++ \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Fichiers requis par setuptools avant `pip install -e` (src/, readme dans pyproject)
COPY pyproject.toml README.md ./
COPY src/ ./src/
RUN pip install --no-cache-dir -e ".[all]"

COPY data/ ./data/
COPY models/ ./models/

ENV PYTHONPATH=/app/src
# Cohérent avec la copie WORKDIR (overridable par -e au run)
ENV F1BETS_DATA_DIR=/app/data
ENV F1BETS_MODELS_DIR=/app/models

CMD ["uvicorn", "f1bets.api.main:app", "--host", "0.0.0.0", "--port", "8000"]

