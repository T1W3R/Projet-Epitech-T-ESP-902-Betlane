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
  Color,
  FontFamily,
  FontSize,
  Padding,
  Border,
} from "../../GlobalStyles";
import { useHeaderHeight } from "../utils/responsive";
import { Ionicons } from "@expo/vector-icons";
import { mockTeams, teamMembers } from "../../src/data/mockData";

const StatsScreen = () => {
  const navigation = useNavigation<BottomTabNavigationProp<TabParamList>>();
  const headerHeight = useHeaderHeight();
  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    // Simuler un délai de rafraîchissement (les données sont mockées)
    await new Promise((r) => setTimeout(r, 500));
    setRefreshing(false);
  }, []);

  const currentUserId = "user1";
  const currentUserTeamId = "1";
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

  return (
    <View style={styles.container}>
      <Header
        centerContent={
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text style={styles.title}>Statistiques</Text>
          </View>
        }
      />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: headerHeight + 12 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Color.colorGray100}
            colors={[Color.colorGray100]}
            progressBackgroundColor={Color.colorGray100}
            progressViewOffset={headerHeight}
          />
        }
      >
        <View style={styles.content}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mes performances</Text>
            <View style={styles.statCard}>
              <View style={styles.statRow}>
                <Ionicons name="trophy" size={24} color={Color.colorGold} />
                <View style={styles.statInfo}>
                  <Text style={styles.statLabel}>Paris gagnés</Text>
                  <Text style={styles.statValue}>
                    {wonBets} / {totalBets}
                  </Text>
                </View>
              </View>
            </View>
            <View style={styles.statCard}>
              <View style={styles.statRow}>
                <Ionicons
                  name="trending-up"
                  size={24}
                  color={Color.colorGold}
                />
                <View style={styles.statInfo}>
                  <Text style={styles.statLabel}>Taux de réussite</Text>
                  <Text style={styles.statValue}>{winRate}%</Text>
                </View>
              </View>
            </View>
            <View style={styles.statCard}>
              <View style={styles.statRow}>
                <Ionicons name="flame" size={24} color={Color.colorGold} />
                <View style={styles.statInfo}>
                  <Text style={styles.statLabel}>Série en cours</Text>
                  <Text style={styles.statValue}>
                    {currentStreak} victoires
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mes points</Text>
            <View style={styles.statCard}>
              <View style={styles.statRow}>
                <Ionicons name="star" size={24} color={Color.colorGold} />
                <View style={styles.statInfo}>
                  <Text style={styles.statLabel}>Cette semaine</Text>
                  <Text style={styles.statValue}>
                    +{userData.weekPoints} points
                  </Text>
                </View>
              </View>
            </View>
            <View style={styles.statCard}>
              <View style={styles.statRow}>
                <Ionicons name="calendar" size={24} color={Color.colorGold} />
                <View style={styles.statInfo}>
                  <Text style={styles.statLabel}>Ce mois</Text>
                  <Text style={styles.statValue}>
                    +{userData.monthPoints} points
                  </Text>
                </View>
              </View>
            </View>
            <View style={styles.statCard}>
              <View style={styles.statRow}>
                <Ionicons name="podium" size={24} color={Color.colorGold} />
                <View style={styles.statInfo}>
                  <Text style={styles.statLabel}>Total saison</Text>
                  <Text style={styles.statValue}>
                    +{userData.monthPoints * 2} points
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mon écurie</Text>
            <View style={styles.statCard}>
              <View style={styles.statRow}>
                <View
                  style={[
                    styles.teamBadge,
                    {
                      backgroundColor: currentTeam?.color || Color.colorGray400,
                    },
                  ]}
                />
                <View style={styles.statInfo}>
                  <Text style={styles.statLabel}>Nom de l'écurie</Text>
                  <Text style={styles.statValue}>
                    {currentTeam?.name || "Aucune écurie"}
                  </Text>
                </View>
              </View>
            </View>
            <View style={styles.statCard}>
              <View style={styles.statRow}>
                <Ionicons name="people" size={24} color={Color.colorGold} />
                <View style={styles.statInfo}>
                  <Text style={styles.statLabel}>Membres de l'écurie</Text>
                  <Text style={styles.statValue}>
                    {currentTeam?.members || 0} membres
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
      <CustomRefreshLoader refreshing={refreshing} />
      <View style={styles.navbarContainer}>
        <BottomNavigation activeIcon={2} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Color.colorGray100,
  },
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
  title: {
    fontSize: FontSize.fs_26,
    fontFamily: FontFamily.ntfGrantBold,
    fontWeight: "700",
    textAlign: "center",
    color: Color.colorWhite,
  },
  section: {
    gap: Padding.padding_12,
  },
  sectionTitle: {
    fontSize: FontSize.fs_20,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
    marginBottom: Padding.padding_8,
  },
  statCard: {
    backgroundColor: Color.colorGray200,
    borderRadius: Border.br_6,
    padding: Padding.padding_16,
    borderWidth: 1,
    borderColor: Color.colorGray400,
  },
  statRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_16,
  },
  statInfo: {
    flex: 1,
  },
  statLabel: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
    marginBottom: Padding.padding_4,
  },
  statValue: {
    fontSize: FontSize.fs_17,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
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
