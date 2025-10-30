import AsyncStorage from "@react-native-async-storage/async-storage";
import type { LiveRaceData } from "../services/f1DataService";

const LAST_LIVE_DATA_KEY = "last_live_race_data";

export async function saveLastLiveData(data: LiveRaceData | null) {
  try {
    if (!data) return;
    const json = JSON.stringify(data);
    await AsyncStorage.setItem(LAST_LIVE_DATA_KEY, json);
  } catch {}
}

export async function loadLastLiveData(): Promise<LiveRaceData | null> {
  try {
    const json = await AsyncStorage.getItem(LAST_LIVE_DATA_KEY);
    if (!json) return null;
    return JSON.parse(json) as LiveRaceData;
  } catch {
    return null;
  }
}


