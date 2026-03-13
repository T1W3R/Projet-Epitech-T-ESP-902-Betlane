import * as React from "react";
import { QualifyingDriver, RaceStage } from "../../src/data/mockData";
import {
  getPrediction,
  savePrediction,
  UserPrediction,
} from "../services/predictionService";

export function usePredictionSync(params: {
  teamId: string;
  raceId: string;
  stage: RaceStage;
  type: UserPrediction["type"] | null;
  rankedDrivers: QualifyingDriver[];
  setRankedDrivers: (drivers: QualifyingDriver[]) => void;
  pool: QualifyingDriver[];
}) {
  const { teamId, raceId, stage, type, rankedDrivers, setRankedDrivers, pool } =
    params;

  React.useEffect(() => {
    let active = true;
    if (!type) return;
    (async () => {
      const pred = await getPrediction(teamId, raceId, stage);
      if (!active || !pred) return;
      const mapped = pred.selections
        .map((id) => pool.find((d) => d.id === id))
        .filter(Boolean) as QualifyingDriver[];
      if (mapped.length > 0) setRankedDrivers(mapped);
    })();
    return () => {
      active = false;
    };
  }, [teamId, raceId, stage, type]);

  const persist = React.useCallback(async () => {
    if (!type) return;
    const selectionIds = rankedDrivers.map((d) => d.id);
    await savePrediction(teamId, raceId, stage, type, selectionIds);
  }, [teamId, raceId, stage, type, rankedDrivers]);

  return { persist };
}
