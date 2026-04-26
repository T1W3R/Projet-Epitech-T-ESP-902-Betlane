from __future__ import annotations

import logging

import pandas as pd

logger = logging.getLogger(__name__)


def validate_data_quality(
    df: pd.DataFrame, table_name: str
) -> tuple[bool, list[str]]:
    errors: list[str] = []

    if df.empty:
        errors.append(f"{table_name}: DataFrame is empty")
        return False, errors

    null_threshold = 0.5
    for col in df.columns:
        null_pct = df[col].isna().sum() / len(df)
        if null_pct > null_threshold:
            errors.append(f"{table_name}.{col}: {null_pct:.1%} null values")

    if errors:
        return False, errors

    return True, []


def validate_schema(
    df: pd.DataFrame, required_cols: list[str]
) -> tuple[bool, list[str]]:
    errors: list[str] = []
    missing_cols = set(required_cols) - set(df.columns)

    if missing_cols:
        errors.append(f"Missing columns: {missing_cols}")

    return len(errors) == 0, errors


def validate_uniqueness(
    df: pd.DataFrame, unique_cols: list[str]
) -> tuple[bool, int]:
    if not unique_cols:
        return True, 0

    duplicates = df.duplicated(subset=unique_cols).sum()

    if duplicates > 0:
        logger.warning("Found %s duplicate rows for %s", duplicates, unique_cols)

    return duplicates == 0, int(duplicates)


def validate_data(
    df: pd.DataFrame,
    table_name: str,
    required_cols: list[str] | None = None,
    unique_cols: list[str] | None = None,
) -> bool:
    is_valid = True
    errors: list[str] = []

    quality_ok, quality_errors = validate_data_quality(df, table_name)
    is_valid = is_valid and quality_ok
    errors.extend(quality_errors)

    if required_cols:
        schema_ok, schema_errors = validate_schema(df, required_cols)
        is_valid = is_valid and schema_ok
        errors.extend(schema_errors)

    if unique_cols:
        unique_ok, duplicates = validate_uniqueness(df, unique_cols)
        is_valid = is_valid and unique_ok

    if errors:
        logger.error("Validation failed for %s: %s", table_name, errors)
    else:
        logger.info("Validation passed for %s", table_name)

    return is_valid
