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
import { currentRace, raceLeaderboard, Race } from "../../src/data/mockData";
import type { RaceStage } from "../../src/data/mockData";
import { useF1SeasonData } from "../hooks/useF1SeasonData";
import RaceDropdown from "../components/RaceDropdown";
import { useAppSelector } from "../store";
import {
  useGetLiveRaceDataQuery,
  useGetSessionResultsQuery,
} from "../services/f1Api";
import { f1Api } from "../services/f1Api";
import { Pressable } from "react-native";
import { useBetting } from "../hooks/useBetting";
import { placeBet } from "../services/bettingService";
import { f1DataService, LiveRaceData } from "../services/f1DataService";
import { Ionicons } from "@expo/vector-icons";
import Spinner from "../components/Spinner";
import CustomRefreshLoader from "../components/CustomRefreshLoader";
import {
  fetchAISuggestions,
  AISuggestions,
} from "../services/aiService";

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
    getNextRace,
    getNextStage,
    getStagesForRace,
    getStageSchedule,
    STAGE_LABELS,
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

  const isPastRace = React.useMemo(() => {
    const raceDate = new Date(selectedRace.date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    raceDate.setHours(0, 0, 0, 0);
    return raceDate < today;
  }, [selectedRace.date]);

  const skipLiveData =
    isPastRace && !!(cachedEntry?.data || savedData);

  const {
    data: raceData,
    isLoading: loading,
    error,
    refetch,
    isFetching,
  } = useGetLiveRaceDataQuery(undefined, {
    skip: skipLiveData,
    refetchOnMountOrArgChange: false,
    pollingInterval: 0,
  });
  const lastUpdatedMs = useAppSelector((s) => s.raceCache.lastUpdated);
  const lastUpdate = React.useMemo(
    () => (lastUpdatedMs ? new Date(lastUpdatedMs) : new Date()),
    [lastUpdatedMs],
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
      const next = getNextRace();
      setSelectedRace(next);
      setSelectedStage(getNextStage(next) ?? "race");
    }
  }, [allRaces.length, getNextRace, getNextStage]);

  const handleRaceSelect = React.useCallback(
    (race: Race) => {
      setSelectedRace(race);
      setSelectedStage(getNextStage(race) ?? "race");
    },
    [getNextStage],
  );

  const [testResult, setTestResult] = React.useState<string | null>(null);
  const [testing, setTesting] = React.useState(false);
  const [testMode, setTestMode] = React.useState(false);
  const [testStatusIndex, setTestStatusIndex] = React.useState(0);
  const betting = useBetting(currentRace.id);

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

  // Données live uniquement pour l'étape "race"
  const isLiveRace = React.useMemo(() => {
    if (selectedStage !== "race") return false;
    if (
      !displayData ||
      (displayData.race.status !== "live" &&
        displayData.race.status !== "finished")
    )
      return false;
    if (selectedRace.id === displayData.race.id) return true;
    const sameCountry =
      (selectedRace.country || "").toLowerCase() ===
      (displayData.race.country || "").toLowerCase();
    const sameYear =
      new Date(selectedRace.date).getFullYear() ===
      new Date(displayData.race.date).getFullYear();
    return sameCountry && sameYear;
  }, [displayData, selectedRace, selectedStage]);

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
    fetchAISuggestions(raceYear, raceRound, selectedRace.name).then((result) => {
      if (cancelled) return;

      setAiLoading(false);
      if (!result) {
        setAiUnavailable(true);
      } else {
        setAiData(result);
        setAiUnavailable(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [aiRequested, selectedRace.id, isLiveRace, allRaces, selectedRace.date, selectedRace.name]);


  const effectiveRace = React.useMemo(() => {
    if (selectedRace.schedule) return selectedRace;
    const match = allRaces.find(
      (r) =>
        (r.country || "").toLowerCase() ===
          (selectedRace.country || "").toLowerCase() &&
        new Date(r.date).getFullYear() ===
          new Date(selectedRace.date).getFullYear(),
    );
    return match ? { ...selectedRace, schedule: match.schedule, isSprintWeekend: match.isSprintWeekend } : selectedRace;
  }, [selectedRace, allRaces]);

  const stageSchedule = React.useMemo(
    () => getStageSchedule(effectiveRace, selectedStage),
    [effectiveRace, selectedStage],
  );

  const needSessionResults =
    selectedStage !== "race" ||
    !isLiveRace ||
    displayData?.race?.status === "finished";
  const { data: sessionResults, isLoading: sessionResultsLoading } =
    useGetSessionResultsQuery(
      { race: selectedRace, stage: selectedStage },
      {
        skip: !needSessionResults,
        pollingInterval: 0,
        refetchOnMountOrArgChange: 120,
      },
    );

  const hasFinalStandings =
    selectedStage === "race" &&
    sessionResults &&
    sessionResults.length > 0;

  const isQualifyingFinished =
    (selectedStage === "qualifying" || selectedStage === "sprint_qualifying") &&
    sessionResults &&
    sessionResults.length > 0;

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
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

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
                <Spinner size={20} />
                <Text style={styles.loadingText}>
                  Chargement des données en direct...
                </Text>
              </View>
            ) : error && !displayData ? (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{errorMessage}</Text>
                <Text style={styles.errorSubtext}>
                  Affichage des dernières données disponibles
                </Text>
              </View>
            ) : null}

            {!displayData &&
              !testMode &&
              !loading &&
              (() => {
                const next = getNextRace();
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
              race={selectedRace}
              selectedStage={selectedStage}
              onStageSelect={setSelectedStage}
              stages={getStagesForRace(effectiveRace)}
              stageLabels={STAGE_LABELS}
              currentLap={isLiveRace ? displayData?.currentLap : undefined}
              totalLaps={isLiveRace ? displayData?.totalLaps : undefined}
              circuitInfo={isLiveRace ? displayData?.circuitInfo : undefined}
            />

            <RaceStatusCard
              stageLabel={STAGE_LABELS[selectedStage]}
              status={
                isLiveRace
                  ? displayData?.status
                  : isQualifyingFinished
                    ? "checkered"
                    : undefined
              }
              reason={
                isLiveRace
                  ? displayData?.flagReason
                  : isQualifyingFinished
                    ? selectedStage === "sprint_qualifying"
                      ? "Qualif Sprint terminée"
                      : "Qualifications terminées"
                    : undefined
              }
              raceDate={
                !isLiveRace && !isQualifyingFinished && stageSchedule
                  ? stageSchedule.date
                  : undefined
              }
              raceName={selectedRace.name}
              raceTime={
                !isLiveRace && !isQualifyingFinished && stageSchedule
                  ? stageSchedule.time
                  : undefined
              }
            />

            {/* AI Prediction Card removed from here, now in Modal */}


            <LiveLeaderboard
              stageLabel={
                selectedStage === "race"
                  ? "Classement"
                  : STAGE_LABELS[selectedStage] || "Classement"
              }
              drivers={
                isLiveRace &&
                selectedStage === "race" &&
                displayData?.race?.status !== "finished"
                  ? displayData?.leaderboard || raceLeaderboard
                  : []
              }
              sessionResults={needSessionResults ? sessionResults : undefined}
              isFinished={
                hasFinalStandings ||
                (isLiveRace && displayData?.race?.status === "finished")
              }
              showLeaderboard={true}
              stageSchedule={stageSchedule}
              isLoading={needSessionResults && sessionResultsLoading}
            />

            {isLiveRace && displayData && betting.markets.length > 0 && (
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
            {displayData && (
              <View style={styles.updateIndicator}>
                <Text style={styles.updateText}>
                  Dernière mise à jour: {lastUpdate.toLocaleTimeString()}
                </Text>
                <Pressable
                  onPress={refetch}
                  style={styles.refreshButton}
                  disabled={loading || isFetching}
                >
                  <Ionicons
                    name="refresh"
                    size={16}
                    color={loading ? Color.colorGray500 : Color.colorGold}
                  />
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
          <Text style={styles.aiBubbleIcon}><Ionicons name="sparkles-outline" size={24} color={Color.colorGray100} /></Text>
        </TouchableOpacity>
      {/* )} */}

      {/* ── AI Prediction Chat Modal ── */}
      <AIChatModal
        visible={aiVisible}
        onClose={() => setAiVisible(false)}
        aiData={aiData ? { items: aiData.items, narrative: aiData.narrative } : null}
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
