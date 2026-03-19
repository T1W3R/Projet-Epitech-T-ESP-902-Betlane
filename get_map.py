import pandas as pd
df = pd.read_parquet('IA/f1bets/data/processed/train.parquet')
print(df[df['season'] == 2024][['driver_id', 'constructor_id']].drop_duplicates().sort_values('driver_id'))
