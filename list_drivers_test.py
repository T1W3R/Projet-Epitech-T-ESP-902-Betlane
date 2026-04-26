import pandas as pd
df = pd.read_parquet('IA/f1bets/data/processed/train.parquet')
print(df[['driver_id', 'name', 'constructor_id']].drop_duplicates())
