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
import { Bug, ChevronLeft, Plus } from "lucide-react-native";
import { useLiveRaceData } from "../hooks/useLiveRaceData";
import { ActivityIndicator, Pressable } from "react-native";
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

const RaceScreen = () => {
  const navigation = useNavigation<BottomTabNavigationProp<TabParamList>>();
  const { raceData, loading, error, lastUpdate, refresh } =
    useLiveRaceData(true);
  const [selectedRace, setSelectedRace] = React.useState(currentRace);
  const [testResult, setTestResult] = React.useState<string | null>(null);
  const [testing, setTesting] = React.useState(false);
  const [testMode, setTestMode] = React.useState(false);
  const [testStatusIndex, setTestStatusIndex] = React.useState(0);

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

  React.useEffect(() => {
    const dataToUse = testMode ? testRaceData : raceData;
    if (dataToUse) {
      const raceId = dataToUse.race.id;

      setSelectedRace((prev) => {
        if (prev.id !== raceId) {
          return dataToUse.race;
        }
        return prev;
      });
    }
  }, [raceData, testRaceData, testMode]);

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
        rightButton={
          <Pressable onPress={handleTestConnection} style={{ padding: 4 }}>
            <Bug size={20} color={Color.colorWhite} />
          </Pressable>
        }
      />
      <ScrollView
        style={styles.homeScreen}
        contentContainerStyle={styles.homeScreenScrollViewContent}
      >
        <View style={styles.raceDetails}>
          <View style={styles.raceInfo}>
            {loading && !raceData ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={Color.colorGold} />
                <Text style={styles.loadingText}>
                  Chargement des données en direct...
                </Text>
              </View>
            ) : error && !raceData ? (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{error}</Text>
                <Text style={styles.errorSubtext}>
                  Affichage des dernières données disponibles
                </Text>
              </View>
            ) : null}

            {!raceData && getNextRace && !testMode && !loading && (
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
            {!loading && (raceData || testMode) && (
              <>
                <RaceInfoCard
                  race={selectedRace}
                  currentLap={
                    testMode ? testRaceData?.currentLap : raceData?.currentLap
                  }
                  totalLaps={
                    testMode ? testRaceData?.totalLaps : raceData?.totalLaps
                  }
                  circuitInfo={
                    testMode ? testRaceData?.circuitInfo : raceData?.circuitInfo
                  }
                />
                <RaceStatusCard
                  status={testMode ? testRaceData?.status : raceData?.status}
                  reason={
                    testMode ? testRaceData?.flagReason : raceData?.flagReason
                  }
                />
                <LiveLeaderboard
                  drivers={
                    testMode
                      ? testRaceData?.leaderboard
                      : raceData?.leaderboard || raceLeaderboard
                  }
                />
              </>
            )}
            {testResult && (
              <View style={styles.testResultContainer}>
                <Text style={styles.testResultText}>{testResult}</Text>
                <Pressable onPress={() => setTestResult(null)}>
                  <Ionicons name="close" size={16} color={Color.colorWhite} />
                </Pressable>
              </View>
            )}
            {raceData && (
              <View style={styles.updateIndicator}>
                <Text style={styles.updateText}>
                  Dernière mise à jour: {lastUpdate.toLocaleTimeString()}
                </Text>
                <Pressable
                  onPress={refresh}
                  style={styles.refreshButton}
                  disabled={loading}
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
});

export default RaceScreen;
