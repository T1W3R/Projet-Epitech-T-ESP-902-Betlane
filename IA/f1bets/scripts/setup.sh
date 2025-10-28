#!/bin/bash

set -e

echo "F1Bets Setup Script"
echo "==================="

if [ ! -f ".env" ]; then
    echo "Creating .env from .env.example..."
    cp .env.example .env
    echo "Please edit .env with your configuration"
fi

if docker-compose ps 2>/dev/null | grep -q "postgres"; then
    echo "PostgreSQL container already running"
else
    echo "Starting PostgreSQL container..."
    docker-compose up -d postgres
    echo "Waiting for PostgreSQL to be ready..."
    sleep 5
fi

if [ ! -d ".venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv .venv
fi

echo "Activating virtual environment..."
source .venv/bin/activate

echo "Installing dependencies..."
pip install --upgrade pip
pip install -e ".[all,dev]"

echo "Initializing database..."
python -m f1bets.database.migrate

echo "Setup complete!"
echo ""
echo "Next steps:"
echo "1. Review and edit .env if needed"
echo "2. Run pipeline: python -m f1bets.pipeline.orchestrator"
echo "3. Train models: python -m f1bets.modeling.train_lightgbm --target podium"
echo "4. Start API: uvicorn f1bets.api.main:app --reload"

