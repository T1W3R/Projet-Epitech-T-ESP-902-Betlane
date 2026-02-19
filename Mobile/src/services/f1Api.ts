import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query/react";
import { f1DataService, LiveRaceData } from "./f1DataService";
import {
  getSeasonRaces,
  getSeasonDrivers,
  getSeasonTeams,
} from "./f1ApiService";
import { saveLastLiveData } from "../utils/persistence";
import { setLastUpdated, setLastData } from "../features/race/raceCacheSlice";
import type { Race, QualifyingDriver, Team } from "../data/mockData";

export const f1Api = createApi({
  reducerPath: "f1Api",
  baseQuery: fakeBaseQuery(),
  tagTypes: ["Live", "Season"],
  endpoints: (builder) => ({
    getLiveRaceData: builder.query<LiveRaceData | null, void>({
      async queryFn() {
        try {
          const data = await f1DataService.getLiveRaceData();
          return { data };
        } catch (e: any) {
          return {
            error: { status: "CUSTOM_ERROR", error: e?.message || "error" },
          } as any;
        }
      },
      providesTags: ["Live"],
      keepUnusedDataFor: 60,
      async onQueryStarted(_, { queryFulfilled, dispatch }) {
        try {
          const { data } = await queryFulfilled;
          if (data) {
            dispatch(setLastUpdated(Date.now()));
            dispatch(setLastData(data));
            saveLastLiveData(data);
          }
        } catch {}
      },
    }),
    forceRefresh: builder.mutation<void, void>({
      queryFn: async () => ({ data: undefined }),
      invalidatesTags: ["Live"],
    }),
    getSeasonRaces: builder.query<Race[], number>({
      async queryFn(year) {
        try {
          const data = await getSeasonRaces(year);
          return { data };
        } catch (e: any) {
          return {
            error: { status: "CUSTOM_ERROR", error: e?.message || "error" },
          } as any;
        }
      },
      providesTags: ["Season"],
      keepUnusedDataFor: 3600,
    }),
    getSeasonDrivers: builder.query<QualifyingDriver[], number>({
      async queryFn(year) {
        try {
          const data = await getSeasonDrivers(year);
          return { data };
        } catch (e: any) {
          return {
            error: { status: "CUSTOM_ERROR", error: e?.message || "error" },
          } as any;
        }
      },
      providesTags: ["Season"],
      keepUnusedDataFor: 3600,
    }),
    getSeasonTeams: builder.query<Team[], number>({
      async queryFn(year) {
        try {
          const data = await getSeasonTeams(year);
          return { data };
        } catch (e: any) {
          return {
            error: { status: "CUSTOM_ERROR", error: e?.message || "error" },
          } as any;
        }
      },
      providesTags: ["Season"],
      keepUnusedDataFor: 3600,
    }),
  }),
});

export const {
  useGetLiveRaceDataQuery,
  useForceRefreshMutation,
  useGetSeasonRacesQuery,
  useGetSeasonDriversQuery,
  useGetSeasonTeamsQuery,
} = f1Api;
