import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { LiveRaceData } from "../../services/f1DataService";

type RaceCacheState = {
  lastUpdated: number | null;
  error: string | null;
  loading: boolean;
  lastData: LiveRaceData | null;
};

const initialState: RaceCacheState = {
  lastUpdated: null,
  error: null,
  loading: false,
  lastData: null,
};

const raceCacheSlice = createSlice({
  name: "raceCache",
  initialState,
  reducers: {
    setLoading(state, action: PayloadAction<boolean>) {
      state.loading = action.payload;
    },
    setError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
    },
    setLastUpdated(state, action: PayloadAction<number | null>) {
      state.lastUpdated = action.payload;
    },
    clearCache(state) {
      state.lastUpdated = null;
      state.error = null;
      state.loading = false;
    },
    setLastData(state, action: PayloadAction<LiveRaceData | null>) {
      state.lastData = action.payload;
    },
  },
});

export const { setLoading, setError, setLastUpdated, clearCache, setLastData } =
  raceCacheSlice.actions;
export default raceCacheSlice.reducer;
