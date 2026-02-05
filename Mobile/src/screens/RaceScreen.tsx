import * as React from "react";
import { ScrollView, StyleSheet, View, Text } from "react-native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { TabParamList } from "../types";
import Header from "../components/Header";
import RaceInfoCard from "../components/RaceInfoCard";
import RaceStatusCard from "../components/RaceStatusCard";
import LiveLeaderboard from "../components/LiveLeaderboard";
import BottomNavigation from "../components/BottomNavigation";
import { Color, FontFamily, FontSize, Width } from "../../GlobalStyles";
import {
  currentRace,
  raceLeaderboard,
  allRaces,
  Race,
} from "../../src/data/mockData";
import RaceDropdown from "../components/RaceDropdown";
import { useAppSelector } from "../store";
import { useGetLiveRaceDataQuery } from "../services/f1Api";
import { f1Api } from "../services/f1Api";
import { ActivityIndicator, Pressable } from "react-native";
import { useBetting } from "../hooks/useBetting";
import { placeBet } from "../services/bettingService";
import { f1DataService, LiveRaceData } from "../services/f1DataService";
import { Ionicons } from "@expo/vector-icons";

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

// Fonction helper pour trouver la prochaine course à venir
const findNextRace = (): Race => {
  const now = new Date();
  const nextRace = allRaces.find((race) => {
    const raceDate = new Date(race.date);
    return raceDate > now;
  });
  // Si aucune course à venir, retourne la dernière course
  return nextRace || allRaces[allRaces.length - 1] || currentRace;
};

const RaceScreen = () => {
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
  const {
    data: raceData,
    isLoading: loading,
    error,
    refetch,
    isFetching,
  } = useGetLiveRaceDataQuery(undefined, { refetchOnMountOrArgChange: false });
  const cachedEntry = useAppSelector(f1Api.endpoints.getLiveRaceData.select());
  const savedData = useAppSelector((s) => s.raceCache.lastData);
  const lastUpdatedMs = useAppSelector((s) => s.raceCache.lastUpdated);
  const lastUpdate = React.useMemo(
    () => (lastUpdatedMs ? new Date(lastUpdatedMs) : new Date()),
    [lastUpdatedMs]
  );
  const errorMessage = React.useMemo(() => {
    if (!error) return null;
    const anyErr: any = error as any;
    if (typeof anyErr === "string") return anyErr;
    if (anyErr?.error) return String(anyErr.error);
    return "Erreur";
  }, [error]);
  const [selectedRace, setSelectedRace] = React.useState(() => findNextRace());
  const [testResult, setTestResult] = React.useState<string | null>(null);
  const [testing, setTesting] = React.useState(false);
  const [testMode, setTestMode] = React.useState(false);
  const [testStatusIndex, setTestStatusIndex] = React.useState(0);
  const betting = useBetting(currentRace.id);
  const [placing, setPlacing] = React.useState<string | null>(null);

  const getNextRace = React.useMemo(() => {
    const now = new Date();
    return allRaces.find((race) => {
      const raceDate = new Date(race.date);
      return raceDate > now;
    });
  }, []);

  const testRaceData = React.useMemo(() => {
    if (testMode && testStatuses[testStatusIndex]) {
      return f1DataService.getTestRaceData(
        testStatuses[testStatusIndex].status,
        testStatuses[testStatusIndex].reason
      );
    }
    return null;
  }, [testMode, testStatusIndex]);

  const displayData = React.useMemo(() => {
    if (testMode) return testRaceData;
    return raceData || cachedEntry?.data || savedData || localMockRef.current;
  }, [testMode, testRaceData, raceData, cachedEntry, savedData]);

  // Détermine si la course sélectionnée est la course en direct
  const isLiveRace = React.useMemo(() => {
    return displayData && selectedRace.id === displayData.race.id;
  }, [displayData, selectedRace.id]);

  const handleTestConnection = async () => {
    if (!testMode) {
      setTesting(true);
      setTestResult(null);
      try {
        const result = await f1DataService.testConnection();
        setTestResult(
          result.success
            ? `✅ ${result.message}\nDonnées: ${JSON.stringify(
                result.data
              ).substring(0, 100)}...`
            : `❌ ${result.message}`
        );
      } catch (err) {
        setTestResult(
          `❌ Erreur: ${err instanceof Error ? err.message : "Erreur inconnue"}`
        );
      } finally {
        setTesting(false);
      }
    } else {
      const nextIndex = (testStatusIndex + 1) % testStatuses.length;
      setTestStatusIndex(nextIndex);
    }
  };

  const handleToggleTestMode = () => {
    setTestMode(!testMode);
    if (!testMode) {
      setTestStatusIndex(0);
      setTestResult(
        "Mode test activé - Cliquez sur le bouton pour changer de flag"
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
            onRaceSelect={setSelectedRace}
          />
        }
      />
      <ScrollView
        style={styles.homeScreen}
        contentContainerStyle={styles.homeScreenScrollViewContent}
      >
        <View style={styles.raceDetails}>
          <View style={styles.raceInfo}>
            {loading && !displayData ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={Color.colorGold} />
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

            {!displayData && getNextRace && !testMode && !loading && (
              <View style={styles.nextRaceCard}>
                <Text style={styles.nextRaceTitle}>📅 Prochaine course</Text>
                <Text style={styles.nextRaceName}>{getNextRace.name}</Text>
                <Text style={styles.nextRaceDetails}>
                  {getNextRace.circuit} • {getNextRace.country}
                </Text>
                <Text style={styles.nextRaceDate}>
                  {new Date(getNextRace.date).toLocaleDateString("fr-FR", {
                    weekday: "long",
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </Text>
              </View>
            )}
            <RaceInfoCard
              race={selectedRace}
              currentLap={isLiveRace ? displayData?.currentLap : undefined}
              totalLaps={isLiveRace ? displayData?.totalLaps : undefined}
              circuitInfo={isLiveRace ? displayData?.circuitInfo : undefined}
            />

            {isLiveRace && displayData ? (
              <>
                <RaceStatusCard
                  status={displayData?.status}
                  reason={displayData?.flagReason}
                />
                <LiveLeaderboard
                  drivers={displayData?.leaderboard || raceLeaderboard}
                />
              </>
            ) : (
              <View style={styles.raceInfoMessage}>
                <Text style={styles.raceInfoMessageText}>
                  {selectedRace.status === "finished"
                    ? "🏁 Course terminée"
                    : selectedRace.status === "upcoming"
                    ? "📅 Course à venir"
                    : "ℹ️ Informations de la course"}
                </Text>
                <Text style={styles.raceInfoMessageSubtext}>
                  {selectedRace.status === "finished"
                    ? "Les résultats de cette course sont archivés"
                    : selectedRace.status === "upcoming"
                    ? `Programmée le ${new Date(
                        selectedRace.date
                      ).toLocaleDateString("fr-FR", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}`
                    : "Sélectionnez la course en direct pour voir le classement"}
                </Text>
              </View>
            )}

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
      <View style={styles.navbarContainer}>
        <BottomNavigation activeIcon={0} />
      </View>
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
    paddingTop: 125,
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
    width: 380,
    flexDirection: "row",
    paddingLeft: 14,
    paddingBottom: 28,
  },
  raceInfo: {
    width: Width.width_366,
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
});

export default RaceScreen;
