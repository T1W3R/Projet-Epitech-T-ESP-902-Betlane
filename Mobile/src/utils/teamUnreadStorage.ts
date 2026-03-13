import AsyncStorage from "@react-native-async-storage/async-storage";

const LAST_READ_PREFIX = "team_last_read_";

export async function getLastReadAt(teamId: string): Promise<number | null> {
  const key = `${LAST_READ_PREFIX}${teamId}`;
  const val = await AsyncStorage.getItem(key);
  if (!val) return null;
  const n = parseInt(val, 10);
  return isNaN(n) ? null : n;
}

export async function setLastReadAt(teamId: string, timestamp: number): Promise<void> {
  const key = `${LAST_READ_PREFIX}${teamId}`;
  await AsyncStorage.setItem(key, String(timestamp));
}
