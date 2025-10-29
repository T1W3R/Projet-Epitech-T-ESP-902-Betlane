import { useState, useEffect, useCallback } from "react";
import { f1DataService, LiveRaceData } from "../services/f1DataService";

export const useLiveRaceData = (autoUpdate: boolean = true) => {
  const [raceData, setRaceData] = useState<LiveRaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [isFirstLoad, setIsFirstLoad] = useState(true);

  const updateRaceData = useCallback(async () => {
    try {
      // Mettre loading à true seulement pour le premier chargement
      if (isFirstLoad) {
        setLoading(true);
      }
      setError(null);
      const data = await f1DataService.getLiveRaceData();
      if (data) {
        setRaceData(data);
        setLastUpdate(new Date());
        if (isFirstLoad) {
          setIsFirstLoad(false);
          setLoading(false);
        }
      } else {
        if (isFirstLoad) {
          setError("Aucune course en direct disponible");
          setLoading(false);
          setIsFirstLoad(false);
        }
      }
    } catch (err) {
      if (isFirstLoad) {
        setError(err instanceof Error ? err.message : "Erreur inconnue");
        setLoading(false);
        setIsFirstLoad(false);
      }
    }
  }, [isFirstLoad]);

  useEffect(() => {
    // Initialisation - le premier chargement garde loading à true jusqu'à ce que les données arrivent
    updateRaceData();

    if (autoUpdate) {
      // Démarre les mises à jour automatiques en temps réel
      // Les mises à jour suivantes ne mettent pas loading à true pour ne pas bloquer l'interface
      f1DataService.startLiveUpdates((data) => {
        setRaceData(data);
        setLastUpdate(new Date());
        // Si c'est le premier chargement et qu'on reçoit des données, on arrête le loading
        if (isFirstLoad) {
          setIsFirstLoad(false);
          setLoading(false);
        }
      }, 5000); // Mise à jour toutes les 5 secondes pour un affichage en pseudo temps réel

      return () => {
        f1DataService.stopLiveUpdates();
      };
    }

    // Polling manuel si autoUpdate est désactivé
    if (!autoUpdate) {
      const interval = setInterval(updateRaceData, 5000);
      return () => clearInterval(interval);
    }
  }, [autoUpdate, updateRaceData, isFirstLoad]);

  const refresh = useCallback(() => {
    updateRaceData();
  }, [updateRaceData]);

  return {
    raceData,
    loading,
    error,
    lastUpdate,
    refresh,
  };
};
