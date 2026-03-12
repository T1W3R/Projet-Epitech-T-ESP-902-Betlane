import * as React from "react";
import {
  useGetSeasonRacesQuery,
  useGetSeasonDriversQuery,
  useGetSeasonTeamsQuery,
} from "../services/f1Api";
import {
  Race,
  RaceStage,
  QualifyingDriver,
  allRaces as fallbackRaces,
  qualifyingDrivers as fallbackDrivers,
} from "../data/mockData";

/** Saison F1 cible : la prochaine à venir (2026). */
const TARGET_SEASON = 2026;

/** Ordre des étapes pour un weekend sprint (Qualif Sprint → Sprint → Qualif Course → Course) */
const SPRINT_STAGES: RaceStage[] = [
  "sprint_qualifying",
  "sprint",
  "qualifying",
  "race",
];
/** Ordre pour un weekend classique (Quali → Course) */
const CLASSIC_STAGES: RaceStage[] = ["qualifying", "race"];

/** Retourne la date/heure d'une étape pour comparaison */
function getStageDateTime(race: Race, stage: RaceStage): Date | null {
  const s = race.schedule;
  if (!s) return null;
  const item =
    stage === "sprint_qualifying"
      ? s.sprintQualifying
      : stage === "sprint"
        ? s.sprint
        : stage === "qualifying"
          ? s.qualifying
          : s.race;
  if (!item?.date) return null;
  const dateStr = item.date;
  const timeStr = item.time || "12:00";
  return new Date(`${dateStr}T${timeStr}:00`);
}

/** Prochaine étape à venir (pas encore démarrée) */
export function getNextStage(race: Race): RaceStage | null {
  if (!race.schedule) return "race";
  const stages = race.isSprintWeekend ? SPRINT_STAGES : CLASSIC_STAGES;
  const now = new Date();
  for (const stage of stages) {
    const dt = getStageDateTime(race, stage);
    if (dt && dt > now) return stage;
  }
  return null;
}

/** Liste des étapes pour une course (ordre du weekend) */
export function getStagesForRace(race: Race): RaceStage[] {
  if (!race.schedule) return ["race"];
  return race.isSprintWeekend ? SPRINT_STAGES : CLASSIC_STAGES;
}

/** Date et heure d'une étape pour une course et une étape données */
export function getStageSchedule(
  race: Race,
  stage: RaceStage
): { date: string; time?: string } | null {
  const s = race.schedule;
  if (!s) return null;
  const item =
    stage === "sprint_qualifying"
      ? s.sprintQualifying
      : stage === "sprint"
        ? s.sprint
        : stage === "qualifying"
          ? s.qualifying
          : s.race;
  if (!item?.date) return null;
  return { date: item.date, time: item.time };
}

/** Vrai si on peut encore parier sur cette étape (elle n'a pas démarré) */
export function canBetOnStage(race: Race, stage: RaceStage): boolean {
  const dt = getStageDateTime(race, stage);
  return dt !== null && dt > new Date();
}

/** Libellé français pour une étape */
export const STAGE_LABELS: Record<RaceStage, string> = {
  sprint_qualifying: "Qualif Sprint",
  sprint: "Sprint",
  qualifying: "Qualif Course",
  race: "Course",
};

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
    getNextStage,
    getStagesForRace,
    getStageSchedule,
    canBetOnStage,
    STAGE_LABELS,
  };
}
