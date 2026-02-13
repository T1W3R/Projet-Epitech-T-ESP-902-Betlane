import * as React from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Pressable,
  Image,
  RefreshControl,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import {
  Color,
  FontFamily,
  FontSize,
  Padding,
  Border,
} from "../../GlobalStyles";
import { useHeaderHeight } from "../utils/responsive";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../store/auth/AuthContext";
import { getLeaderboard, LeaderboardEntry } from "../services/rankingService";
import { getTeamById, Team } from "../services/teamService";
import Header from "../components/Header";
import CustomRefreshLoader from "../components/CustomRefreshLoader";
import { ChevronLeft } from "lucide-react-native";
type LeaderboardScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  "Leaderboard"
>;

type PeriodFilter = "today" | "week" | "month";

const LeaderboardScreen = () => {
  const navigation = useNavigation<LeaderboardScreenNavigationProp>();
  const route = useRoute();
  const { teamId } = route.params as { teamId: string };
  const { user } = useAuth();
  const headerHeight = useHeaderHeight();
  const [period, setPeriod] = React.useState<PeriodFilter>("week");
  
  const [members, setMembers] = React.useState<LeaderboardEntry[]>([]);
  const [team, setTeam] = React.useState<Team | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);

  const loadData = React.useCallback(async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      const [teamData, leaderboardData] = await Promise.all([
        getTeamById(teamId),
        getLeaderboard(teamId, user.id),
      ]);
      setTeam(teamData);
      setMembers(leaderboardData);
    } catch (err) {
      console.error("Failed to load leaderboard", err);
    } finally {
      setLoading(false);
    }
  }, [teamId, user?.id]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const top3 = members.slice(0, 3);

  if (!team && !loading) {
    return (
      <View style={styles.container}>
        <Header
          leftButton={
            <Pressable onPress={() => navigation.goBack()}>
              <ChevronLeft size={24} color={Color.colorWhite} />
            </Pressable>
          }
          centerContent={<Text style={styles.teamTitle}>Team not found</Text>}
        />
      </View>
    );
  }

  const formatPoints = (points: number) => {
    if (points === 0) return "+0";
    return `+${points}`;
  };

  const renderTop3Podium = () => {
    if (top3.length < 3) return null;

    return (
      <View style={styles.podiumContainer}>
        {/* 2ème place - Gauche */}
        <View style={[styles.podiumItem, styles.podiumItemSecond]}>
          <Text style={styles.podiumRank}>2</Text>
          <Ionicons
            name="triangle"
            size={20}
            color="#FF8700"
            style={styles.podiumIcon}
          />
          <View
            style={[
              styles.avatarContainer,
              styles.avatarContainerSecond,
              { backgroundColor: top3[1].avatarColor || Color.colorGray400 },
            ]}
          >
            <Text style={styles.avatarInitial}>
              {top3[1].identifier.charAt(0)}
            </Text>
          </View>
          <Text style={styles.podiumIdentifier}>{top3[1].identifier}</Text>
        </View>

        {/* 1ère place - Centre */}
        <View style={[styles.podiumItem, styles.podiumItemFirst]}>
          <Text style={styles.podiumRank}>1</Text>
          <Ionicons
            name="trophy"
            size={28}
            color="#FFD700"
            style={styles.podiumIcon}
          />
          <View
            style={[
              styles.avatarContainer,
              styles.avatarContainerFirst,
              { backgroundColor: top3[0].avatarColor || Color.colorGray400 },
            ]}
          >
            <Text style={styles.avatarInitial}>
              {top3[0].identifier.charAt(0)}
            </Text>
          </View>
          <Text style={styles.podiumIdentifier}>{top3[0].identifier}</Text>
        </View>

        {/* 3ème place - Droite */}
        <View style={[styles.podiumItem, styles.podiumItemThird]}>
          <Text style={styles.podiumRank}>3</Text>
          <Ionicons
            name="caret-down"
            size={20}
            color={Color.colorWhite}
            style={styles.podiumIcon}
          />
          <View
            style={[
              styles.avatarContainer,
              styles.avatarContainerThird,
              { backgroundColor: top3[2].avatarColor || Color.colorGray400 },
            ]}
          >
            <Text style={styles.avatarInitial}>
              {top3[2].identifier.charAt(0)}
            </Text>
          </View>
          <Text style={styles.podiumIdentifier}>{top3[2].identifier}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Header
        leftButton={
          <Pressable onPress={() => navigation.goBack()}>
            <ChevronLeft size={24} color={Color.colorWhite} />
          </Pressable>
        }
        centerContent={
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text style={styles.teamTitle}>{team?.name || "Loading..."}</Text>
          </View>
        }
      />
      <View style={[styles.tabsWrapper, { top: headerHeight }]}>
        <View style={styles.tabsContainer}>
          <Pressable
            style={[styles.tab, period === "today" && styles.tabActive]}
            onPress={() => setPeriod("today")}
          >
            <Text
              style={[
                styles.tabText,
                period === "today" && styles.tabTextActive,
              ]}
            >
              Aujourd'hui
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tab, period === "week" && styles.tabActive]}
            onPress={() => setPeriod("week")}
          >
            <Text
              style={[
                styles.tabText,
                period === "week" && styles.tabTextActive,
              ]}
            >
              Semaine
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tab, period === "month" && styles.tabActive]}
            onPress={() => setPeriod("month")}
          >
            <Text
              style={[
                styles.tabText,
                period === "month" && styles.tabTextActive,
              ]}
            >
              Mois
            </Text>
          </Pressable>
        </View>
      </View>
      <View style={[styles.content, { marginTop: headerHeight + 50 }]}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
            refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Color.colorGray300}
              colors={[Color.colorGray300]}
              progressBackgroundColor={Color.colorGray300}
              progressViewOffset={headerHeight}
            />
          }
        >
          {renderTop3Podium()}

          <Text style={styles.leaderboardTitle}>Classement</Text>

          <View style={styles.leaderboardList}>
            {members.map((member, index) => {
              const points =
                period === "today"
                  ? member.todayPoints
                  : period === "week"
                  ? member.weekPoints
                  : member.monthPoints;
              return (
                <View key={member.id} style={styles.leaderboardRow}>
                  <Text style={styles.rank}>{index + 1}</Text>
                  <Text style={styles.identifier}>{member.identifier}</Text>
                  <Text style={styles.username}>{member.username}</Text>
                  <Text style={styles.points}>{formatPoints(points)}</Text>
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>
      <CustomRefreshLoader refreshing={refreshing} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Color.colorGray100,
  },
  teamTitle: {
    fontSize: FontSize.fs_20,
    fontFamily: FontFamily.ntfGrantBold,
    fontWeight: "700",
    textAlign: "center",
    color: Color.colorWhite,
  },
  tabsWrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 998,
    backgroundColor: Color.colorGray300,
  },
  tabsContainer: {
    flexDirection: "row",
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_8,
    gap: Padding.padding_8,
  },
  tab: {
    flex: 1,
    paddingVertical: Padding.padding_8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Border.br_6,
  },
  tabActive: {
    backgroundColor: Color.colorGray400,
  },
  tabText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
    fontWeight: "400",
  },
  tabTextActive: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interSemiBold,
    fontWeight: "600",
  },
  content: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: Padding.padding_24,
  },
  podiumContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_24,
    gap: Padding.padding_4,
    minHeight: 280,
  },
  podiumItem: {
    alignItems: "center",
    justifyContent: "flex-start",
  },
  podiumItemFirst: {
    flex: 1.2,
    marginBottom: 0,
    zIndex: 2,
  },
  podiumItemSecond: {
    flex: 1,
    marginBottom: 40,
    zIndex: 1,
  },
  podiumItemThird: {
    flex: 1,
    marginBottom: 40,
    zIndex: 1,
  },
  podiumRank: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
    marginBottom: Padding.padding_4,
  },
  podiumIcon: {
    marginBottom: Padding.padding_8,
  },
  avatarContainer: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 5,
    borderColor: Color.colorWhite,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Padding.padding_10,
    overflow: "hidden",
  },
  avatarContainerFirst: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 6,
  },
  avatarContainerSecond: {
    width: 70,
    height: 70,
  },
  avatarContainerThird: {
    width: 70,
    height: 70,
  },
  avatarInitial: {
    fontSize: FontSize.fs_24,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
    textAlign: "center",
  },
  podiumIdentifier: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
    letterSpacing: 1,
  },
  leaderboardTitle: {
    fontSize: FontSize.fs_24,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
    textAlign: "center",
    marginTop: Padding.padding_24,
    marginBottom: Padding.padding_16,
  },
  leaderboardList: {
    paddingHorizontal: Padding.padding_16,
  },
  leaderboardRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Padding.padding_12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
  },
  rank: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
    width: 35,
  },
  identifier: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
    width: 70,
    letterSpacing: 1,
  },
  username: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
    flex: 1,
  },
  points: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
    textAlign: "right",
  },
});

export default LeaderboardScreen;
