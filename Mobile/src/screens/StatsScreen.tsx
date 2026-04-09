import * as React from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  Text,
  Pressable,
  RefreshControl,
} from "react-native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { TabParamList } from "../types";
import Header from "../components/Header";
import CustomRefreshLoader from "../components/CustomRefreshLoader";
import BottomNavigation from "../components/BottomNavigation";
import {
  FontFamily,
  FontSize,
  Padding,
  Border,
} from "../../GlobalStyles";
import { Ionicons } from "@expo/vector-icons";
import { mockTeams, teamMembers } from "../../src/data/mockData";
import { useTheme } from "../store/theme/ThemeContext";

const StatsScreen = () => {
  const navigation = useNavigation<BottomTabNavigationProp<TabParamList>>();
  const [refreshing, setRefreshing] = React.useState(false);
  const { colors } = useTheme();

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    // Simuler un délai de rafraîchissement (les données sont mockées)
    await new Promise((r) => setTimeout(r, 500));
    setRefreshing(false);
  }, []);

  const currentUserId = "user1";
  const currentUserTeamId = "red_bull";
  const userData = teamMembers[currentUserTeamId]?.find(
    (m) => m.id === currentUserId,
  ) || {
    username: "hbrs_",
    identifier: "BAR",
    todayPoints: 0,
    weekPoints: 53,
    monthPoints: 180,
  };
  const currentTeam = mockTeams.find((t) => t.id === currentUserTeamId);

  const totalBets = 28;
  const wonBets = 19;
  const winRate = Math.round((wonBets / totalBets) * 100);
  const currentStreak = 4;

  const dynamicStyles = React.useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.colorGray100,
    },
    title: {
      fontSize: FontSize.fs_26,
      fontFamily: FontFamily.ntfGrantBold,
      fontWeight: "700",
      textAlign: "center",
      color: colors.colorWhite,
    },
    sectionTitle: {
      fontSize: FontSize.fs_20,
      fontFamily: FontFamily.interBold,
      fontWeight: "700",
      color: colors.colorWhite,
      marginBottom: Padding.padding_8,
    },
    statCard: {
      backgroundColor: colors.colorGray200,
      borderRadius: Border.br_6,
      padding: Padding.padding_16,
      borderWidth: 1,
      borderColor: colors.colorGray400,
    },
    statLabel: {
      fontSize: FontSize.fs_14,
      fontFamily: FontFamily.interRegular,
      color: colors.colorGray500,
      marginBottom: Padding.padding_4,
    },
    statValue: {
      fontSize: FontSize.fs_17,
      fontFamily: FontFamily.interBold,
      fontWeight: "700",
      color: colors.colorWhite,
    },
  }), [colors]);

  return (
    <View style={dynamicStyles.container}>
      <Header
        centerContent={
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text style={dynamicStyles.title}>Statistiques</Text>
          </View>
        }
      />
      <ScrollView
        style={staticStyles.scrollView}
        contentContainerStyle={[
          staticStyles.scrollContent,
          { paddingTop: 12 },
        ]}
        showsVerticalScrollIndicator={false}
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
        <View style={staticStyles.content}>
          <View style={staticStyles.section}>
            <Text style={dynamicStyles.sectionTitle}>Mes performances</Text>
            <View style={dynamicStyles.statCard}>
              <View style={staticStyles.statRow}>
                <Ionicons name="trophy" size={24} color={colors.colorGold} />
                <View style={staticStyles.statInfo}>
                  <Text style={dynamicStyles.statLabel}>Paris gagnés</Text>
                  <Text style={dynamicStyles.statValue}>
                    {wonBets} / {totalBets}
                  </Text>
                </View>
              </View>
            </View>
            <View style={dynamicStyles.statCard}>
              <View style={staticStyles.statRow}>
                <Ionicons
                  name="trending-up"
                  size={24}
                  color={colors.colorGold}
                />
                <View style={staticStyles.statInfo}>
                  <Text style={dynamicStyles.statLabel}>Taux de réussite</Text>
                  <Text style={dynamicStyles.statValue}>{winRate}%</Text>
                </View>
              </View>
            </View>
            <View style={dynamicStyles.statCard}>
              <View style={staticStyles.statRow}>
                <Ionicons name="flame" size={24} color={colors.colorGold} />
                <View style={staticStyles.statInfo}>
                  <Text style={dynamicStyles.statLabel}>Série en cours</Text>
                  <Text style={dynamicStyles.statValue}>
                    {currentStreak} victoires
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={staticStyles.section}>
            <Text style={dynamicStyles.sectionTitle}>Mes points</Text>
            <View style={dynamicStyles.statCard}>
              <View style={staticStyles.statRow}>
                <Ionicons name="star" size={24} color={colors.colorGold} />
                <View style={staticStyles.statInfo}>
                  <Text style={dynamicStyles.statLabel}>Cette semaine</Text>
                  <Text style={dynamicStyles.statValue}>
                    +{userData.weekPoints} points
                  </Text>
                </View>
              </View>
            </View>
            <View style={dynamicStyles.statCard}>
              <View style={staticStyles.statRow}>
                <Ionicons name="calendar" size={24} color={colors.colorGold} />
                <View style={staticStyles.statInfo}>
                  <Text style={dynamicStyles.statLabel}>Ce mois</Text>
                  <Text style={dynamicStyles.statValue}>
                    +{userData.monthPoints} points
                  </Text>
                </View>
              </View>
            </View>
            <View style={dynamicStyles.statCard}>
              <View style={staticStyles.statRow}>
                <Ionicons name="podium" size={24} color={colors.colorGold} />
                <View style={staticStyles.statInfo}>
                  <Text style={dynamicStyles.statLabel}>Total saison</Text>
                  <Text style={dynamicStyles.statValue}>
                    +{userData.monthPoints * 2} points
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={staticStyles.section}>
            <Text style={dynamicStyles.sectionTitle}>Mon écurie</Text>
            <View style={dynamicStyles.statCard}>
              <View style={staticStyles.statRow}>
                <View
                  style={[
                    staticStyles.teamBadge,
                    {
                      backgroundColor: currentTeam?.color || colors.colorGray400,
                    },
                  ]}
                />
                <View style={staticStyles.statInfo}>
                  <Text style={dynamicStyles.statLabel}>Nom de l'écurie</Text>
                  <Text style={dynamicStyles.statValue}>
                    {currentTeam?.name || "Aucune écurie"}
                  </Text>
                </View>
              </View>
            </View>
            <View style={dynamicStyles.statCard}>
              <View style={staticStyles.statRow}>
                <Ionicons name="people" size={24} color={colors.colorGold} />
                <View style={staticStyles.statInfo}>
                  <Text style={dynamicStyles.statLabel}>Membres de l'écurie</Text>
                  <Text style={dynamicStyles.statValue}>
                    {currentTeam?.members || 0} membres
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
      <CustomRefreshLoader refreshing={refreshing} />
      <View style={staticStyles.navbarContainer}>
        <BottomNavigation activeIcon={2} />
      </View>
    </View>
  );
};

const staticStyles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
    paddingHorizontal: Padding.padding_16,
  },
  content: {
    gap: Padding.padding_24,
  },
  section: {
    gap: Padding.padding_12,
  },
  statRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_16,
  },
  statInfo: {
    flex: 1,
  },
  teamBadge: {
    width: 32,
    height: 32,
    borderRadius: Border.br_6,
  },
  navbarContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
});

export default StatsScreen;
