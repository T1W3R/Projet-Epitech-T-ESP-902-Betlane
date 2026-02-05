import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query/react";
import { f1DataService, LiveRaceData } from "./f1DataService";
import { saveLastLiveData } from "../utils/persistence";
import { setLastUpdated, setLastData } from "../features/race/raceCacheSlice";

export const f1Api = createApi({
  reducerPath: "f1Api",
  baseQuery: fakeBaseQuery(),
  tagTypes: ["Live"],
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
  }),
});

export const { useGetLiveRaceDataQuery, useForceRefreshMutation } = f1Api;
