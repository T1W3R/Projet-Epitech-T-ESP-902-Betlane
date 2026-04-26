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
  getEmulatorTestRace,
  EMULATOR_TEST_RACE_ID,
} from "../data/mockData";
import { isEmulatorConfigured } from "../utils/emulatorConfig";

/** Saison F1 cible : année en cours (pour GP en direct). */
const TARGET_SEASON = new Date().getFullYear();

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

/** Durée approximative d'une course F1 (en ms) */
const RACE_DURATION_MS = 2 * 60 * 60 * 1000;
/** Délai après la fin du GP avant d'afficher la prochaine course (en ms) */
const GP_COOLDOWN_MS = 30 * 60 * 1000;
/** Marge avant le début (min) pour considérer la course "en direct" */
const RACE_PRE_START_MARGIN_MS = 30 * 60 * 1000;

/** Fin du weekend GP (début course + durée + cooldown) */
function getGpEndWithCooldown(race: Race): Date | null {
  const raceStart = getStageDateTime(race, "race");
  if (!raceStart) return null;
  return new Date(raceStart.getTime() + RACE_DURATION_MS + GP_COOLDOWN_MS);
}

/** Vrai si le weekend a démarré (première session passée) */
function hasWeekendStarted(race: Race): boolean {
  if (!race.schedule) return false;
  const firstStage = race.isSprintWeekend ? "sprint_qualifying" : "qualifying";
  const dt = getStageDateTime(race, firstStage);
  return dt !== null && dt <= new Date();
}

/** Vrai si le GP est terminé (30 min après la fin de la course) */
export function isGpFinished(race: Race): boolean {
  const gpEnd = getGpEndWithCooldown(race);
  if (!gpEnd) return true;
  return new Date() > gpEnd;
}

/**
 * Vrai si la course est en direct (heure de début passée, course en cours).
 * Utilisé pour activer le polling live uniquement pendant la fenêtre de course.
 */
export function isRaceLiveBySchedule(race: Race): boolean {
  const raceStart = getStageDateTime(race, "race");
  if (!raceStart) return false;
  const now = new Date();
  const windowEnd = new Date(raceStart.getTime() + RACE_DURATION_MS);
  const windowStart = new Date(raceStart.getTime() - RACE_PRE_START_MARGIN_MS);
  return now >= windowStart && now <= windowEnd;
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
  const all = race.isSprintWeekend ? SPRINT_STAGES : CLASSIC_STAGES;
  const filtered = all.filter((stage) => getStageDateTime(race, stage) !== null);
  return filtered.length > 0 ? filtered : ["race"];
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
    const base = apiRaces && apiRaces.length > 0 ? apiRaces : fallbackRaces;
    if (isEmulatorConfigured()) {
      return [getEmulatorTestRace(), ...base];
    }
    return base;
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
    // En mode émulateur, on cible la course de test pour que les prédictions
    // de groupe et autres outils "course à venir" pointent dessus.
    if (isEmulatorConfigured()) {
      const emulatorRace = allRaces.find((r) => r.id === EMULATOR_TEST_RACE_ID);
      if (emulatorRace) return emulatorRace;
    }
    const now = new Date();
    // On utilise l'heure réelle de l'étape "race" si disponible, pour ne pas
    // basculer sur la course suivante dès minuit UTC du jour de course.
    const next = allRaces.find((race) => {
      const raceStart = getStageDateTime(race, "race");
      if (raceStart) return raceStart > now;
      return new Date(race.date) > now;
    });
    return next || allRaces[allRaces.length - 1] || allRaces[0];
  }, [allRaces]);

  /**
   * Course "ouverte aux paris" : la prochaine course dont au moins une étape
   * n'a pas encore commencé. Évite de revenir sur une course en cours / passée.
   */
  const getNextBettableRace = React.useCallback((): Race => {
    if (allRaces.length === 0) {
      const { currentRace } = require("../data/mockData");
      return currentRace;
    }
    if (isEmulatorConfigured()) {
      const emulatorRace = allRaces.find((r) => r.id === EMULATOR_TEST_RACE_ID);
      if (emulatorRace) return emulatorRace;
    }
    const next = allRaces.find((race) => getNextStage(race) !== null);
    return next || getNextRace();
  }, [allRaces, getNextRace]);

  /** Course en cours (weekend démarré, GP pas fini). Sinon prochaine course. */
  const getDefaultRace = React.useCallback((): Race => {
    if (allRaces.length === 0) {
      const { currentRace } = require("../data/mockData");
      return currentRace;
    }
    if (isEmulatorConfigured()) {
      const emulatorRace = allRaces.find((r) => r.id === EMULATOR_TEST_RACE_ID);
      if (emulatorRace) return emulatorRace;
    }
    const current = allRaces.find(
      (race) => hasWeekendStarted(race) && !isGpFinished(race)
    );
    return current ?? getNextRace();
  }, [allRaces, getNextRace]);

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
    getNextBettableRace,
    getDefaultRace,
    getQualifyingDriversByTeam,
    isLoading,
    fromApi: !racesError && !driversError && !!apiRaces?.length,
    getNextStage,
    getStagesForRace,
    getStageSchedule,
    canBetOnStage,
    STAGE_LABELS,
    isGpFinished,
    isRaceLiveBySchedule,
  };
}
