import * as React from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  Text,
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
import { getPersonalStats } from "../services/personalStaatsService";
import { PersonalStats } from "../types/stats";

const StatsScreen = () => {
  const navigation = useNavigation<BottomTabNavigationProp<TabParamList>>();
  const [refreshing, setRefreshing] = React.useState(false);
  const [stats, setStats] = React.useState<PersonalStats | null>(null);

  const loadStats = React.useCallback(async () => {
    const data = await getPersonalStats();
    setStats(data);
  }, []);

  React.useEffect(() => {
    loadStats();
  }, [loadStats]);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await loadStats();
    setRefreshing(false);
  }, [loadStats]);

  const winRate =
    stats && stats.totalBets > 0
      ? Math.round((stats.wonBets / stats.totalBets) * 100)
      : 0;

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
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingTop: 12 }]}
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
        <View style={styles.content}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mes performances</Text>

            <View style={styles.statCard}>
              <View style={styles.statRow}>
                <Ionicons name="trophy" size={24} color={Color.colorGold} />
                <View style={styles.statInfo}>
                  <Text style={styles.statLabel}>Paris gagnés</Text>
                  <Text style={styles.statValue}>
                    {stats?.wonBets ?? 0} / {stats?.totalBets ?? 0}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statRow}>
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

            <View style={styles.statCard}>
              <View style={styles.statRow}>
                <Ionicons name="flame" size={24} color={Color.colorGold} />
                <View style={styles.statInfo}>
                  <Text style={styles.statLabel}>Série en cours</Text>
                  <Text style={styles.statValue}>
                    {stats?.currentStreak ?? 0} victoires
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
                    +{stats?.weekPoints ?? 0} points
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
                    +{stats?.monthPoints ?? 0} points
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
                    +{stats?.seasonPoints ?? 0} points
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
                    staticStyles.teamBadge,
                    {
                      backgroundColor:
                        stats?.teamColor || Color.colorGray400,
                    },
                  ]}
                />
                <View style={styles.statInfo}>
                  <Text style={styles.statLabel}>Nom de l'écurie</Text>
                  <Text style={styles.statValue}>
                    {stats?.teamName || "Aucune écurie"}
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
                    {stats?.teamMembersCount ?? 0} membres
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