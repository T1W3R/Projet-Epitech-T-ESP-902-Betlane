import * as React from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  Text,
  RefreshControl,
  Modal,
  TouchableOpacity,
} from "react-native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { TabParamList } from "../types";
import Header from "../components/Header";
import RaceInfoCard from "../components/RaceInfoCard";
import RaceStatusCard from "../components/RaceStatusCard";
import LiveLeaderboard from "../components/LiveLeaderboard";
import AIPredictionCard from "../components/AIPredictionCard";
import AIChatModal from "../components/AIChatModal";
import BottomNavigation from "../components/BottomNavigation";

import { Color, FontFamily, FontSize } from "../../GlobalStyles";
import {
  currentRace,
  raceLeaderboard,
  Race,
  EMULATOR_TEST_RACE_ID,
} from "../../src/data/mockData";
import type { RaceStage } from "../../src/data/mockData";
import { useF1SeasonData } from "../hooks/useF1SeasonData";
import RaceDropdown from "../components/RaceDropdown";
import { useAppSelector } from "../store";
import {
  useGetLiveRaceDataQuery,
  useGetSessionResultsQuery,
  useGetStartingGridQuery,
} from "../services/f1Api";
import { f1Api } from "../services/f1Api";
import { Pressable } from "react-native";
import { useBetting } from "../hooks/useBetting";
import { placeBet } from "../services/bettingService";
import { f1DataService, LiveRaceData } from "../services/f1DataService";
import { Ionicons } from "@expo/vector-icons";
import Spinner from "../components/Spinner";
import CustomRefreshLoader from "../components/CustomRefreshLoader";
import { fetchAISuggestions, AISuggestions } from "../services/aiService";
import { postRaceResult, settleRace } from "../services/predictionService";

const testStatuses: Array<{
  status: LiveRaceData["status"];
  reason?: string;
}> = [
  { status: "green", reason: "Track Clear" },
  { status: "yellow", reason: "Accident au virage 3" },
  { status: "red", reason: "Conditions météo dangereuses" },
  { status: "sc", reason: "Débris sur la piste" },
  { status: "vsc", reason: "Virtual Safety Car activé" },
  { status: "checkered", reason: "Course terminée" },
];

const RaceScreen = () => {
  const {
    allRaces,
    getDefaultRace,
    getNextStage,
    getStagesForRace,
    getStageSchedule,
    STAGE_LABELS,
    isGpFinished,
    isRaceLiveBySchedule,
  } = useF1SeasonData();
  const localMockRef = React.useRef<LiveRaceData>({
    race: {
      id: "local-mock",
      name: "Chargement...",
      circuit: "",
      country: "",
      date: new Date().toISOString(),
      distance: 305.879,
      laps: 71,
      status: "live",
    },
    leaderboard: [
      {
        id: "ver",
        name: "VER",
        team: "Red Bull",
        position: 1,
        points: 25,
        status: "racing",
      },
      {
        id: "per",
        name: "PER",
        team: "Red Bull",
        position: 2,
        points: 18,
        status: "racing",
      },
      {
        id: "ham",
        name: "HAM",
        team: "Mercedes",
        position: 3,
        points: 15,
        status: "racing",
      },
    ],
    status: "green",
    currentLap: 1,
    totalLaps: 71,
    sessionTime: new Date().toISOString(),
  });
  const navigation = useNavigation<BottomTabNavigationProp<TabParamList>>();
  const cachedEntry = useAppSelector(f1Api.endpoints.getLiveRaceData.select());
  const savedData = useAppSelector((s) => s.raceCache.lastData);

  const [selectedRace, setSelectedRace] = React.useState<Race>(currentRace);
  const [selectedStage, setSelectedStage] = React.useState<RaceStage>("race");
  const hasSetInitialRace = React.useRef(false);
  const prevLeaderboardRef = React.useRef<{ id: string; position: number }[]>(
    [],
  );

  const isPastRace = React.useMemo(() => {
    const raceDate = new Date(selectedRace.date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    raceDate.setHours(0, 0, 0, 0);
    return raceDate < today;
  }, [selectedRace.date]);

  const useEmulator = React.useMemo(() => {
    const url =
      (typeof process !== "undefined" &&
        process.env?.EXPO_PUBLIC_RACE_EMULATOR_URL) ||
      "";
    if (url) return true;
    try {
      const Constants = require("expo-constants").default;
      return !!(Constants.expoConfig?.extra?.raceEmulatorUrl || "").trim();
    } catch {
      return false;
    }
  }, []);

  const effectiveRace = React.useMemo(() => {
    if (selectedRace.schedule) return selectedRace;
    const match = allRaces.find(
      (r) =>
        (r.country || "").toLowerCase() ===
          (selectedRace.country || "").toLowerCase() &&
        new Date(r.date).getFullYear() ===
          new Date(selectedRace.date).getFullYear(),
    );
    return match
      ? {
          ...selectedRace,
          schedule: match.schedule,
          isSprintWeekend: match.isSprintWeekend,
        }
      : selectedRace;
  }, [selectedRace, allRaces]);

  const isLiveWindow =
    selectedStage === "race" && isRaceLiveBySchedule(effectiveRace);
  const skipLiveData = useEmulator ? false : !isLiveWindow;

  const {
    data: raceData,
    isLoading: loading,
    error,
    refetch,
    isFetching,
  } = useGetLiveRaceDataQuery(undefined, {
    skip: skipLiveData,
    refetchOnMountOrArgChange: false,
    pollingInterval: skipLiveData ? 0 : useEmulator ? 2000 : 60000,
  });
  const lastUpdatedMs = useAppSelector((s) => s.raceCache.lastUpdated);
  const [lastManualRefreshMs, setLastManualRefreshMs] = React.useState<
    number | null
  >(null);
  const lastUpdate = React.useMemo(
    () =>
      new Date(
        Math.max(lastUpdatedMs ?? 0, lastManualRefreshMs ?? 0, Date.now()),
      ),
    [lastUpdatedMs, lastManualRefreshMs],
  );
  const errorMessage = React.useMemo(() => {
    if (!error) return null;
    const anyErr: any = error as any;
    if (typeof anyErr === "string") return anyErr;
    if (anyErr?.error) return String(anyErr.error);
    return "Erreur";
  }, [error]);

  React.useEffect(() => {
    if (allRaces.length > 0 && !hasSetInitialRace.current) {
      hasSetInitialRace.current = true;
      const defaultRace = getDefaultRace();
      setSelectedRace(defaultRace);
      setSelectedStage(getNextStage(defaultRace) ?? "race");
    }
  }, [allRaces.length, getDefaultRace, getNextStage]);

  const handleRaceSelect = React.useCallback(
    (race: Race) => {
      setSelectedRace(race);
      setSelectedStage(getNextStage(race) ?? "race");
    },
    [getNextStage],
  );

  const handleViewPastRaceResults = React.useCallback((race: Race) => {
    setSelectedRace(race);
    setSelectedStage("race");
  }, []);

  const pastRaces = React.useMemo(
    () => allRaces.filter((r) => isGpFinished(r)),
    [allRaces, isGpFinished],
  );

  const [testResult, setTestResult] = React.useState<string | null>(null);
  const [testing, setTesting] = React.useState(false);
  const [testMode, setTestMode] = React.useState(false);
  const [testStatusIndex, setTestStatusIndex] = React.useState(0);

  const [placing, setPlacing] = React.useState<string | null>(null);

  const testRaceData = React.useMemo(() => {
    if (testMode && testStatuses[testStatusIndex]) {
      return f1DataService.getTestRaceData(
        testStatuses[testStatusIndex].status,
        testStatuses[testStatusIndex].reason,
      );
    }
    return null;
  }, [testMode, testStatusIndex]);

  const displayData = React.useMemo(() => {
    if (testMode) return testRaceData;
    return raceData || cachedEntry?.data || savedData || localMockRef.current;
  }, [testMode, testRaceData, raceData, cachedEntry, savedData]);

  const countryMatch = React.useCallback((a: string, b: string) => {
    const na = (a || "").toLowerCase().trim();
    const nb = (b || "").toLowerCase().trim();
    if (na === nb) return true;
    const map: Record<string, string> = {
      chine: "china",
      china: "china",
      australie: "australia",
      australia: "australia",
      "great britain": "great britain",
      "royaume-uni": "great britain",
      "états-unis": "united states",
      "united states": "united states",
    };
    return (map[na] || na) === (map[nb] || nb);
  }, []);

  const isEmulator =
    displayData?.race?.id === "emulator-race" ||
    displayData?.race?.id === EMULATOR_TEST_RACE_ID;

  const bettingRaceId = isEmulator
    ? EMULATOR_TEST_RACE_ID
    : displayData?.race?.id || selectedRace.id;
  const betting = useBetting(bettingRaceId);

  // Quand on affiche la course émulateur, on fusionne le statut / date renvoyés
  // en direct par l'émulateur avec les infos du mock (schedule, circuit, etc.),
  // pour que l'UI reflète instantanément : upcoming → live → finished.
  const isEmulatorSelected =
    selectedRace.id === EMULATOR_TEST_RACE_ID ||
    selectedRace.id === "emulator-race";
  const displayRace = React.useMemo<Race>(() => {
    if (isEmulator && isEmulatorSelected && displayData?.race) {
      return {
        ...selectedRace,
        status: displayData.race.status,
        date: displayData.race.date || selectedRace.date,
      };
    }
    return selectedRace;
  }, [isEmulator, isEmulatorSelected, displayData?.race, selectedRace]);
  const isEmulatorLiveNow = isEmulator && displayData?.race?.status === "live";
  const isEmulatorUpcoming =
    isEmulator && displayData?.race?.status === "upcoming";
  const isEmulatorFinished =
    isEmulator && displayData?.race?.status === "finished";

  // Une fois la course terminée, on publie les résultats officiels et on
  // déclenche le règlement des paris côté backend. Le backend envoie alors
  // un message "podium" dans le chat de chaque groupe avec les 3 meilleurs
  // parieurs. L'opération est idempotente (côté backend + déduplication locale).
  const settledRacesRef = React.useRef<Set<string>>(new Set());
  React.useEffect(() => {
    if (!displayData || !bettingRaceId) return;
    const raceStatus = displayData.race?.status;
    if (raceStatus === "finished") return;
    const key = `${bettingRaceId}|race`;
    // Permet un nouvel envoi auto quand l'émulateur relance une nouvelle session.
    settledRacesRef.current.delete(key);
  }, [displayData?.race?.status, bettingRaceId]);

  React.useEffect(() => {
    if (!displayData) return;
    const raceStatus = displayData.race?.status;
    if (raceStatus !== "finished") return;

    const rid = bettingRaceId;
    if (!rid) return;
    const key = `${rid}|race`;
    if (settledRacesRef.current.has(key)) return;

    const top10 = (displayData.leaderboard || [])
      .slice()
      .sort((a, b) => a.position - b.position)
      .slice(0, 10)
      .map((d) => d.id)
      .filter(Boolean);

    if (top10.length === 0) return;

    // On marque immédiatement la clé comme "traitée" pour éviter le spam du
    // polling émulateur (qui refresh displayData toutes les 2s). Même si
    // l'appel échoue, on ne retente pas dans la même session : il faudra
    // rouvrir l'écran / réinitialiser l'app pour réessayer.
    settledRacesRef.current.add(key);
    (async () => {
      try {
        await postRaceResult(rid, "race", top10, top10[0]);
        await settleRace(rid, "race");
      } catch (e) {
        console.warn("[RaceScreen] settle race failed:", (e as Error)?.message);
      }
    })();
  }, [displayData, bettingRaceId]);

  // Données live uniquement pour l'étape "race"
  const isLiveRace = React.useMemo(() => {
    if (selectedStage !== "race") return false;
    if (!displayData) return false;
    // Émulateur de course : afficher les données quelle que soit la course sélectionnée,
    // y compris avant le départ ("upcoming")
    if (
      displayData.race.id === "emulator-race" ||
      displayData.race.id === EMULATOR_TEST_RACE_ID
    ) {
      return true;
    }
    if (
      displayData.race.status !== "live" &&
      displayData.race.status !== "finished"
    )
      return false;
    if (selectedRace.id === displayData.race.id) return true;
    const sameCountry = countryMatch(
      selectedRace.country || "",
      displayData.race.country || "",
    );
    const sameYear =
      new Date(selectedRace.date).getFullYear() ===
      new Date(displayData.race.date).getFullYear();
    return sameCountry && sameYear;
  }, [displayData, selectedRace, selectedStage, countryMatch]);

  // ── AI Prediction state ──
  const [aiData, setAiData] = React.useState<AISuggestions | null>(null);
  const [aiLoading, setAiLoading] = React.useState(false);
  const [aiUnavailable, setAiUnavailable] = React.useState(false);
  const [aiRequested, setAiRequested] = React.useState(false);
  const [aiVisible, setAiVisible] = React.useState(false);

  // Reset AI state when race changes
  React.useEffect(() => {
    setAiData(null);
    setAiRequested(false);
    setAiLoading(false);
    setAiUnavailable(false);
  }, [selectedRace.id]);

  // Fetch AI suggestions manually
  React.useEffect(() => {
    if (!aiRequested || isLiveRace) return;

    let cancelled = false;
    setAiLoading(true);
    setAiUnavailable(false);

    const raceYear = new Date(selectedRace.date).getFullYear();
    const raceIndex = allRaces.findIndex((r) => r.id === selectedRace.id) + 1;
    const raceRound = raceIndex > 0 ? raceIndex : 1;

    console.log(`[RaceScreen] Fetching AI suggestions...`);
    fetchAISuggestions(raceYear, raceRound, selectedRace.name).then(
      (result) => {
        if (cancelled) return;

        setAiLoading(false);
        if (!result) {
          setAiUnavailable(true);
        } else {
          setAiData(result);
          setAiUnavailable(false);
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [
    aiRequested,
    selectedRace.id,
    isLiveRace,
    allRaces,
    selectedRace.date,
    selectedRace.name,
  ]);

  const stageSchedule = React.useMemo(
    () => getStageSchedule(effectiveRace, selectedStage),
    [effectiveRace, selectedStage],
  );

  const needSessionResults =
    !isEmulator &&
    (selectedStage !== "race" ||
      !isLiveRace ||
      displayData?.race?.status === "finished");
  const {
    data: sessionResults,
    isLoading: sessionResultsLoading,
    refetch: refetchSessionResults,
  } = useGetSessionResultsQuery(
    { race: selectedRace, stage: selectedStage },
    {
      skip: !needSessionResults,
      pollingInterval: 0,
      refetchOnMountOrArgChange: false,
    },
  );

  const hasFinalStandings =
    !isEmulator &&
    selectedStage === "race" &&
    sessionResults &&
    sessionResults.length > 0;

  const isBeforeRaceStart =
    !isEmulator &&
    selectedStage === "race" &&
    !hasFinalStandings &&
    (!isLiveRace || (displayData?.currentLap ?? 0) <= 1);
  const { data: startingGrid, refetch: refetchStartingGrid } =
    useGetStartingGridQuery(
      { race: selectedRace },
      {
        skip: !isBeforeRaceStart,
        pollingInterval: 0,
        refetchOnMountOrArgChange: false,
      },
    );

  const isQualifyingFinished =
    (selectedStage === "qualifying" || selectedStage === "sprint_qualifying") &&
    sessionResults &&
    sessionResults.length > 0;

  const liveDrivers =
    isLiveRace &&
    selectedStage === "race" &&
    displayData?.race?.status !== "finished"
      ? displayData?.leaderboard || []
      : [];
  const previousPositions = React.useMemo(() => {
    const m = new Map<string, number>();
    prevLeaderboardRef.current.forEach((d) => m.set(d.id, d.position));
    return m;
  }, [liveDrivers]);
  React.useEffect(() => {
    if (liveDrivers.length > 0) {
      prevLeaderboardRef.current = liveDrivers.map((d) => ({
        id: d.id,
        position: d.position,
      }));
    }
  }, [liveDrivers]);

  const handleTestConnection = async () => {
    if (!testMode) {
      setTesting(true);
      setTestResult(null);
      try {
        const result = await f1DataService.testConnection();
        setTestResult(
          result.success
            ? `✅ ${result.message}\nDonnées: ${JSON.stringify(
                result.data,
              ).substring(0, 100)}...`
            : `❌ ${result.message}`,
        );
      } catch (err) {
        setTestResult(
          `❌ Erreur: ${
            err instanceof Error ? err.message : "Erreur inconnue"
          }`,
        );
      } finally {
        setTesting(false);
      }
    } else {
      const nextIndex = (testStatusIndex + 1) % testStatuses.length;
      setTestStatusIndex(nextIndex);
    }
  };

  const [refreshing, setRefreshing] = React.useState(false);
  const onRefresh = React.useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);

    try {
      const refetchPromises: Array<Promise<unknown>> = [];

      if (!skipLiveData) {
        refetchPromises.push(refetch().unwrap());
      }
      if (needSessionResults) {
        refetchPromises.push(refetchSessionResults().unwrap());
      }
      if (isBeforeRaceStart) {
        refetchPromises.push(refetchStartingGrid().unwrap());
      }

      if (refetchPromises.length > 0) {
        await Promise.allSettled(refetchPromises);
        setLastManualRefreshMs(Date.now());
      }
    } finally {
      setRefreshing(false);
    }
  }, [
    refreshing,
    skipLiveData,
    needSessionResults,
    isBeforeRaceStart,
    refetch,
    refetchSessionResults,
    refetchStartingGrid,
  ]);

  const handleToggleTestMode = () => {
    setTestMode(!testMode);
    if (!testMode) {
      setTestStatusIndex(0);
      setTestResult(
        "Mode test activé - Cliquez sur le bouton pour changer de flag",
      );
    } else {
      setTestResult(null);
    }
  };

  return (
    <View style={styles.container}>
      <Header
        centerContent={
          <RaceDropdown
            selectedRace={selectedRace}
            onRaceSelect={handleRaceSelect}
            liveRace={
              displayData &&
              (displayData.race.status === "live" ||
                displayData.race.status === "finished")
                ? displayData.race
                : undefined
            }
          />
        }
      />
      <ScrollView
        style={styles.homeScreen}
        contentContainerStyle={[
          styles.homeScreenScrollViewContent,
          { paddingTop: 12 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="transparent"
            colors={["transparent"]}
            progressBackgroundColor="transparent"
            progressViewOffset={0}
          />
        }
      >
        <View style={styles.raceDetails}>
          <View style={styles.raceInfo}>
            {loading && !displayData ? (
              <View style={styles.loadingContainer}>
                <Spinner size={50} />
                <Text style={styles.loadingText}>
                  Chargement des données en direct...
                </Text>
              </View>
            ) : error && !displayData ? (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{errorMessage}</Text>
                {useEmulator && (
                  <Text style={styles.errorSubtext}>
                    Émulateur : vérifiez que le serveur tourne (npm run server)
                    et que .env contient EXPO_PUBLIC_RACE_EMULATOR_URL. Sur
                    appareil physique, utilisez l'IP du PC (ex:
                    192.168.1.x:3999).
                  </Text>
                )}
                {!useEmulator && (
                  <Text style={styles.errorSubtext}>
                    Affichage des dernières données disponibles
                  </Text>
                )}
              </View>
            ) : null}

            {!displayData &&
              !testMode &&
              !loading &&
              (() => {
                const next = getDefaultRace();
                return next ? (
                  <View style={styles.nextRaceCard}>
                    <Text style={styles.nextRaceTitle}>
                      📅 Prochaine course
                    </Text>
                    <Text style={styles.nextRaceName}>{next.name}</Text>
                    <Text style={styles.nextRaceDetails}>
                      {next.circuit} • {next.country}
                    </Text>
                    <Text style={styles.nextRaceDate}>
                      {new Date(next.date).toLocaleDateString("fr-FR", {
                        weekday: "long",
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </Text>
                  </View>
                ) : null;
              })()}
            <RaceInfoCard
              race={displayRace}
              selectedStage={selectedStage}
              onStageSelect={setSelectedStage}
              stages={getStagesForRace(effectiveRace)}
              stageLabels={STAGE_LABELS}
              currentLap={isLiveRace ? displayData?.currentLap : undefined}
              totalLaps={isLiveRace ? displayData?.totalLaps : undefined}
              circuitInfo={isLiveRace ? displayData?.circuitInfo : undefined}
            />

            {(() => {
              const emulatorStartIso =
                isEmulator && displayData?.race?.date
                  ? displayData.race.date
                  : null;
              const emulatorStartDate = emulatorStartIso
                ? (() => {
                    const d = new Date(emulatorStartIso);
                    return isNaN(d.getTime()) ? null : d;
                  })()
                : null;
              const emulatorDateStr = emulatorStartDate
                ? emulatorStartDate.toISOString().slice(0, 10)
                : undefined;
              const emulatorTimeStr = emulatorStartDate
                ? `${String(emulatorStartDate.getHours()).padStart(
                    2,
                    "0",
                  )}:${String(emulatorStartDate.getMinutes()).padStart(2, "0")}`
                : undefined;

              const cardStatus = isEmulatorFinished
                ? ("checkered" as const)
                : isEmulatorLiveNow
                  ? displayData?.status
                  : isEmulatorUpcoming
                    ? undefined
                    : isLiveRace
                      ? displayData?.status
                      : isQualifyingFinished
                        ? ("checkered" as const)
                        : undefined;

              const cardReason = isEmulatorFinished
                ? "Course terminée"
                : isEmulatorLiveNow
                  ? displayData?.flagReason
                  : isEmulatorUpcoming
                    ? "Départ programmé"
                    : isLiveRace
                      ? displayData?.flagReason
                      : isQualifyingFinished
                        ? selectedStage === "sprint_qualifying"
                          ? "Qualif Sprint terminée"
                          : "Qualifications terminées"
                        : undefined;

              const cardDate = isEmulatorUpcoming
                ? emulatorDateStr
                : !isLiveRace && !isQualifyingFinished && stageSchedule
                  ? stageSchedule.date
                  : undefined;

              const cardTime = isEmulatorUpcoming
                ? emulatorTimeStr
                : !isLiveRace && !isQualifyingFinished && stageSchedule
                  ? stageSchedule.time
                  : undefined;

              return (
                <RaceStatusCard
                  stageLabel={STAGE_LABELS[selectedStage]}
                  status={cardStatus}
                  reason={cardReason}
                  raceDate={cardDate}
                  raceName={selectedRace.name}
                  raceTime={cardTime}
                />
              );
            })()}

            {/* AI Prediction Card removed from here, now in Modal */}

            <LiveLeaderboard
              stageLabel={
                isEmulator
                  ? "Classement"
                  : isBeforeRaceStart && startingGrid
                    ? "Starting Grid"
                    : isBeforeRaceStart
                      ? "Course"
                      : selectedStage === "race"
                        ? "Classement"
                        : STAGE_LABELS[selectedStage] || "Classement"
              }
              drivers={
                isEmulator
                  ? displayData?.leaderboard || []
                  : isBeforeRaceStart && startingGrid
                    ? []
                    : isLiveRace &&
                        selectedStage === "race" &&
                        displayData?.race?.status !== "finished"
                      ? displayData?.leaderboard || raceLeaderboard
                      : selectedStage === "race"
                        ? displayData?.leaderboard || []
                        : []
              }
              sessionResults={
                isEmulator
                  ? undefined
                  : isBeforeRaceStart && startingGrid
                    ? startingGrid
                    : needSessionResults
                      ? sessionResults
                      : undefined
              }
              isFinished={
                isEmulator
                  ? displayData?.race?.status === "finished"
                  : hasFinalStandings ||
                    (isLiveRace && displayData?.race?.status === "finished")
              }
              showLeaderboard={true}
              stageSchedule={stageSchedule}
              previousPositions={
                isLiveRace &&
                selectedStage === "race" &&
                displayData?.race?.status !== "finished"
                  ? previousPositions
                  : undefined
              }
              isLoading={
                isEmulator
                  ? false
                  : isBeforeRaceStart
                    ? false
                    : needSessionResults && sessionResultsLoading
              }
            />

            {isLiveRace &&
              displayData?.recentOvertakes &&
              displayData.recentOvertakes.length > 0 && (
                <View style={styles.overtakesSection}>
                  <Text style={styles.overtakesTitle}>
                    Derniers dépassements
                  </Text>
                  {displayData.recentOvertakes
                    .slice(-5)
                    .reverse()
                    .map((o, i) => (
                      <View key={i} style={styles.overtakeRow}>
                        <Text style={styles.overtakeText}>
                          <Text style={styles.overtakeDriver}>
                            {o.overtakingDriver}
                          </Text>
                          {" → "}
                          <Text style={styles.overtakeDriver}>
                            {o.overtakenDriver}
                          </Text>
                          {o.lapNumber != null && (
                            <Text style={styles.overtakeLap}>
                              {" "}
                              (tour {o.lapNumber})
                            </Text>
                          )}
                        </Text>
                      </View>
                    ))}
                </View>
              )}

            {pastRaces.length > 0 && (
              <View style={styles.seasonResultsSection}>
                <Text style={styles.seasonResultsTitle}>
                  Résultats de la saison
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.seasonResultsScroll}
                >
                  {pastRaces.map((race) => (
                    <Pressable
                      key={race.id}
                      style={[
                        styles.pastRaceCard,
                        selectedRace.id === race.id &&
                          styles.pastRaceCardSelected,
                      ]}
                      onPress={() => handleViewPastRaceResults(race)}
                    >
                      <Text style={styles.pastRaceName} numberOfLines={1}>
                        {race.name}
                      </Text>
                      <Text style={styles.pastRaceCountry}>{race.country}</Text>
                      <Text style={styles.pastRaceView}>
                        {selectedRace.id === race.id && selectedStage === "race"
                          ? "Résultats affichés"
                          : "Voir résultats"}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}

            {(isLiveRace ||
              (isEmulator && displayData?.race?.status !== "finished")) &&
              displayData &&
              betting.markets.length > 0 && (
                <View style={{ gap: 10 }}>
                  <Text
                    style={{
                      color: Color.colorWhite,
                      fontFamily: FontFamily.interSemiBold,
                      fontSize: 14,
                    }}
                  >
                    Paris disponibles
                  </Text>
                  {betting.markets.map((m) => (
                    <View
                      key={m.id}
                      style={{
                        backgroundColor: Color.colorGray200,
                        borderRadius: 8,
                        padding: 12,
                        gap: 8,
                      }}
                    >
                      <Text
                        style={{
                          color: Color.colorGold,
                          fontFamily: FontFamily.interSemiBold,
                        }}
                      >
                        {m.type === "winner"
                          ? "Vainqueur"
                          : m.type === "podium"
                            ? "Podium"
                            : "Top 10"}
                      </Text>
                      <View
                        style={{
                          flexDirection: "row",
                          flexWrap: "wrap",
                          gap: 8,
                        }}
                      >
                        {(betting.selectionsByMarket[m.id] || []).map((s) => (
                          <Pressable
                            key={s.id}
                            disabled={placing === s.id || s.status !== "open"}
                            onPress={async () => {
                              try {
                                setPlacing(s.id);
                                await placeBet(m.id, s.id, 1);
                              } finally {
                                setPlacing(null);
                              }
                            }}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 8,
                              borderRadius: 6,
                              backgroundColor:
                                s.status === "open"
                                  ? "#3A3A3A"
                                  : Color.colorGray400,
                              opacity: placing === s.id ? 0.6 : 1,
                            }}
                          >
                            <Text
                              style={{
                                color: Color.colorWhite,
                                fontFamily: FontFamily.interRegular,
                              }}
                            >
                              {s.name} @ {s.odds_decimal.toFixed(2)}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ))}
                </View>
              )}
            {testResult && (
              <View style={styles.testResultContainer}>
                <Text style={styles.testResultText}>{testResult}</Text>
                <Pressable onPress={() => setTestResult(null)}>
                  <Ionicons name="close" size={16} color={Color.colorWhite} />
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
      <CustomRefreshLoader refreshing={refreshing} />
      <View style={styles.navbarContainer}>
        <BottomNavigation activeIcon={0} />
      </View>

      {/* ── Floating AI Bubble ── */}
      {/* {selectedStage === "race" && !isLiveRace && ( */}
      <TouchableOpacity
        style={styles.aiBubble}
        onPress={() => setAiVisible(true)}
        activeOpacity={0.8}
      >
        <Text style={styles.aiBubbleIcon}>
          <Ionicons
            name="sparkles-outline"
            size={24}
            color={Color.colorGray100}
          />
        </Text>
      </TouchableOpacity>
      {/* )} */}

      {/* ── AI Prediction Chat Modal ── */}
      <AIChatModal
        visible={aiVisible}
        onClose={() => setAiVisible(false)}
        aiData={
          aiData ? { items: aiData.items, narrative: aiData.narrative } : null
        }
        isLoading={aiLoading}
        isUnavailable={aiUnavailable}
        isInitial={!aiRequested && !aiData}
        onGenerate={() => setAiRequested(true)}
        raceName={selectedRace.name}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Color.colorGray100,
  },
  homeScreenScrollViewContent: {
    flexDirection: "column",
    alignItems: "flex-start",
    justifyContent: "flex-start",
    gap: 14,
    paddingBottom: 80,
  },
  homeScreen: {
    flex: 1,
  },
  navbarContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  raceDetails: {
    width: "100%",
    maxWidth: 600,
    flexDirection: "row",
    paddingHorizontal: 14,
    paddingBottom: 28,
  },
  raceInfo: {
    flex: 1,
    maxWidth: "100%",
    gap: 14,
  },
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    gap: 12,
  },
  loadingText: {
    color: Color.colorWhite,
    fontSize: 14,
    fontFamily: FontFamily.interRegular,
  },
  errorContainer: {
    backgroundColor: Color.colorGray200,
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  errorText: {
    color: "#FF6B6B",
    fontSize: 14,
    fontFamily: FontFamily.interBold,
    textAlign: "center",
  },
  errorSubtext: {
    color: Color.colorGray500,
    fontSize: 12,
    fontFamily: FontFamily.interRegular,
    textAlign: "center",
  },
  updateIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    gap: 8,
  },
  updateText: {
    color: Color.colorGray500,
    fontSize: 11,
    fontFamily: FontFamily.interRegular,
  },
  refreshButton: {
    padding: 4,
  },
  testResultContainer: {
    backgroundColor: Color.colorGray200,
    borderRadius: 8,
    padding: 12,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderWidth: 1,
    borderColor: Color.colorGray400,
  },
  testResultText: {
    color: Color.colorWhite,
    fontSize: 12,
    fontFamily: FontFamily.interRegular,
    flex: 1,
  },
  testBanner: {
    backgroundColor: Color.colorGray200,
    borderRadius: 8,
    padding: 12,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: Color.colorGold,
  },
  testBannerText: {
    color: Color.colorWhite,
    fontSize: 12,
    fontFamily: FontFamily.interBold,
    flex: 1,
  },
  nextRaceCard: {
    backgroundColor: Color.colorGray200,
    borderRadius: 8,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Color.colorGray400,
  },
  nextRaceTitle: {
    color: Color.colorWhite,
    fontSize: 14,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    marginBottom: 8,
  },
  nextRaceName: {
    color: Color.colorGold,
    fontSize: 18,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    marginBottom: 4,
  },
  nextRaceDetails: {
    color: Color.colorGray500,
    fontSize: 12,
    fontFamily: FontFamily.interRegular,
    marginBottom: 8,
  },
  nextRaceDate: {
    color: Color.colorWhite,
    fontSize: 14,
    fontFamily: FontFamily.interRegular,
  },
  seasonResultsSection: {
    gap: 10,
  },
  seasonResultsTitle: {
    color: Color.colorWhite,
    fontSize: 16,
    fontFamily: FontFamily.interSemiBold,
  },
  seasonResultsScroll: {
    gap: 10,
    paddingVertical: 4,
  },
  pastRaceCard: {
    backgroundColor: Color.colorGray200,
    borderRadius: 8,
    padding: 12,
    minWidth: 140,
    borderWidth: 1,
    borderColor: Color.colorGray400,
  },
  pastRaceCardSelected: {
    borderColor: Color.colorGold,
    backgroundColor: "rgba(212, 175, 55, 0.15)",
  },
  pastRaceName: {
    color: Color.colorWhite,
    fontSize: 14,
    fontFamily: FontFamily.interBold,
  },
  pastRaceCountry: {
    color: Color.colorGray500,
    fontSize: 12,
    fontFamily: FontFamily.interRegular,
    marginTop: 4,
  },
  pastRaceView: {
    color: Color.colorGold,
    fontSize: 12,
    fontFamily: FontFamily.interSemiBold,
    marginTop: 8,
  },
  overtakesSection: {
    backgroundColor: Color.colorGray200,
    borderRadius: 8,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: Color.colorGray400,
  },
  overtakesTitle: {
    color: Color.colorWhite,
    fontSize: 14,
    fontFamily: FontFamily.interSemiBold,
    marginBottom: 4,
  },
  overtakeRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  overtakeText: {
    color: Color.colorWhite,
    fontSize: 13,
    fontFamily: FontFamily.interRegular,
  },
  overtakeDriver: {
    color: Color.colorGold,
    fontFamily: FontFamily.interSemiBold,
  },
  overtakeLap: {
    color: Color.colorGray500,
    fontSize: 12,
  },
  raceInfoMessage: {
    backgroundColor: Color.colorGray200,
    borderRadius: 8,
    padding: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: Color.colorGray400,
    alignItems: "center",
    gap: 8,
  },
  raceInfoMessageText: {
    color: Color.colorWhite,
    fontSize: 16,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    textAlign: "center",
  },
  raceInfoMessageSubtext: {
    color: Color.colorGray500,
    fontSize: 12,
    fontFamily: FontFamily.interRegular,
    textAlign: "center",
  },

  /* Floating AI Bubble */
  aiBubble: {
    position: "absolute",
    bottom: 100, // Above bottom nav
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Color.colorWhite,
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    zIndex: 999,
  },
  aiBubbleIcon: {
    fontSize: 30,
  },

  /* Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: Color.colorGray100,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 16,
    paddingBottom: 40,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 204, 0, 0.3)",
  },
});

export default RaceScreen;
