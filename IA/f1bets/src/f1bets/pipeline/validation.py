import pandas as pd
from typing import Dict, List, Tuple
import logging

logger = logging.getLogger(__name__)


def validate_data_quality(df: pd.DataFrame, table_name: str) -> Tuple[bool, List[str]]:
    errors = []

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


def validate_schema(df: pd.DataFrame, required_cols: List[str]) -> Tuple[bool, List[str]]:
    errors = []
    missing_cols = set(required_cols) - set(df.columns)

    if missing_cols:
        errors.append(f"Missing columns: {missing_cols}")

    return len(errors) == 0, errors


def validate_uniqueness(df: pd.DataFrame, unique_cols: List[str]) -> Tuple[bool, int]:
    if not unique_cols:
        return True, 0

    duplicates = df.duplicated(subset=unique_cols).sum()

    if duplicates > 0:
        logger.warning(f"Found {duplicates} duplicate rows for {unique_cols}")

    return duplicates == 0, duplicates


def validate_data(df: pd.DataFrame, table_name: str,
                  required_cols: List[str] = None,
                  unique_cols: List[str] = None) -> bool:

    is_valid = True
    errors = []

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
        logger.error(f"Validation failed for {table_name}: {errors}")
    else:
        logger.info(f"Validation passed for {table_name}")

    return is_valid
