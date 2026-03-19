import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query/react";
import { f1DataService, LiveRaceData } from "./f1DataService";
import {
  getSeasonRaces,
  getSeasonDrivers,
  getSeasonTeams,
} from "./f1ApiService";
import {
  getSessionResults,
  getStartingGrid,
  SessionResultItem,
} from "./f1SessionResultsService";
import { saveLastLiveData } from "../utils/persistence";
import { setLastUpdated, setLastData } from "../features/race/raceCacheSlice";
import type { Race, QualifyingDriver, Team } from "../data/mockData";
import type { RaceStage } from "../data/mockData";

export const f1Api = createApi({
  reducerPath: "f1Api",
  baseQuery: fakeBaseQuery(),
  tagTypes: ["Live", "Season", "SessionResults"],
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
      keepUnusedDataFor: 3600,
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
    getSessionResults: builder.query<
      SessionResultItem[] | null,
      { race: Race; stage: RaceStage }
    >({
      async queryFn({ race, stage }) {
        try {
          const data = await getSessionResults(race, stage);
          return { data };
        } catch (e: any) {
          return {
            error: { status: "CUSTOM_ERROR", error: e?.message || "error" },
          } as any;
        }
      },
      providesTags: (_, __, { race, stage }) => [
        { type: "SessionResults", id: `${race.id}-${stage}` },
      ],
      keepUnusedDataFor: 3600,
    }),
    getStartingGrid: builder.query<SessionResultItem[] | null, { race: Race }>({
      async queryFn({ race }) {
        try {
          const data = await getStartingGrid(race);
          return { data };
        } catch (e: any) {
          return {
            error: { status: "CUSTOM_ERROR", error: e?.message || "error" },
          } as any;
        }
      },
      providesTags: (_, __, { race }) => [
        { type: "SessionResults", id: `starting-grid-${race.id}` },
      ],
      keepUnusedDataFor: 3600,
    }),
  }),
});

export const {
  useGetLiveRaceDataQuery,
  useGetSessionResultsQuery,
  useGetStartingGridQuery,
  useForceRefreshMutation,
  useGetSeasonRacesQuery,
  useGetSeasonDriversQuery,
  useGetSeasonTeamsQuery,
} = f1Api;
