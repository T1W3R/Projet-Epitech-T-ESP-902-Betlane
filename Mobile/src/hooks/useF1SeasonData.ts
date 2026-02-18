import * as React from "react";
import {
  useGetSeasonRacesQuery,
  useGetSeasonDriversQuery,
  useGetSeasonTeamsQuery,
} from "../services/f1Api";
import {
  Race,
  QualifyingDriver,
  allRaces as fallbackRaces,
  qualifyingDrivers as fallbackDrivers,
} from "../data/mockData";

/** Saison F1 cible : la prochaine à venir (2026). */
const TARGET_SEASON = 2026;

export function useF1SeasonData() {
  const year = TARGET_SEASON;
  const {
    data: apiRaces,
    isLoading: racesLoading,
    isError: racesError,
  } = useGetSeasonRacesQuery(year);
  const {
    data: apiDrivers,
    isLoading: driversLoading,
    isError: driversError,
  } = useGetSeasonDriversQuery(year);
  const {
    data: apiTeams,
    isLoading: teamsLoading,
  } = useGetSeasonTeamsQuery(year);

  const allRaces: Race[] = React.useMemo(() => {
    if (apiRaces && apiRaces.length > 0) return apiRaces;
    return fallbackRaces;
  }, [apiRaces]);

  const qualifyingDrivers: QualifyingDriver[] = React.useMemo(() => {
    if (apiDrivers && apiDrivers.length > 0) return apiDrivers;
    return fallbackDrivers;
  }, [apiDrivers]);

  const teams = React.useMemo(() => {
    if (apiTeams && apiTeams.length > 0) return apiTeams;
    const { mockTeams } = require("../data/mockData");
    return mockTeams;
  }, [apiTeams]);

  const getNextRace = React.useCallback((): Race => {
    if (allRaces.length === 0) {
      const { currentRace } = require("../data/mockData");
      return currentRace;
    }
    const now = new Date();
    const next = allRaces.find((race) => new Date(race.date) > now);
    return next || allRaces[allRaces.length - 1] || allRaces[0];
  }, [allRaces]);

  const getQualifyingDriversByTeam = React.useCallback(
    (teamId: string, logoId?: string | null): QualifyingDriver[] => {
      const key = (logoId || teamId).toLowerCase().replace(/\s+/g, "_").replace(/-/g, "_").replace(/_/g, "");
      return qualifyingDrivers.filter((d) => {
        const dKey = d.teamId.toLowerCase().replace(/\s+/g, "_").replace(/-/g, "_").replace(/_/g, "");
        return dKey === key || dKey.includes(key) || key.includes(dKey);
      });
    },
    [qualifyingDrivers]
  );

  const isLoading = racesLoading || driversLoading;

  return {
    allRaces,
    qualifyingDrivers,
    teams,
    getNextRace,
    getQualifyingDriversByTeam,
    isLoading,
    fromApi: !racesError && !driversError && !!apiRaces?.length,
  };
}
