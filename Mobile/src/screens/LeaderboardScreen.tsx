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
import { useTheme } from "../store/theme/ThemeContext";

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
  const { colors } = useTheme();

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

  const dynamicStyles = React.useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.colorGray100,
    },
    teamTitle: {
      fontSize: FontSize.fs_20,
      fontFamily: FontFamily.ntfGrantBold,
      fontWeight: "700",
      textAlign: "center",
      color: colors.colorWhite,
    },
    tabsWrapper: {
      position: "absolute",
      left: 0,
      right: 0,
      zIndex: 998,
      backgroundColor: colors.colorGray300,
    },
    tabActive: {
      backgroundColor: colors.colorGray400,
    },
    tabText: {
      fontSize: FontSize.fs_14,
      fontFamily: FontFamily.interRegular,
      color: colors.colorGray500,
      fontWeight: "400",
    },
    tabTextActive: {
      color: colors.colorWhite,
      fontFamily: FontFamily.interSemiBold,
      fontWeight: "600",
    },
    podiumRank: {
      fontSize: FontSize.fs_16,
      fontFamily: FontFamily.interBold,
      fontWeight: "700",
      color: colors.colorWhite,
      marginBottom: Padding.padding_4,
    },
    avatarContainer: {
      width: 70,
      height: 70,
      borderRadius: 35,
      borderWidth: 5,
      borderColor: colors.colorWhite,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: Padding.padding_10,
      overflow: "hidden",
    },
    avatarInitial: {
      fontSize: FontSize.fs_24,
      fontFamily: FontFamily.interBold,
      fontWeight: "700",
      color: colors.colorWhite,
      textAlign: "center",
    },
    podiumIdentifier: {
      fontSize: FontSize.fs_16,
      fontFamily: FontFamily.interBold,
      fontWeight: "700",
      color: colors.colorWhite,
      letterSpacing: 1,
    },
    leaderboardTitle: {
      fontSize: FontSize.fs_24,
      fontFamily: FontFamily.interBold,
      fontWeight: "700",
      color: colors.colorWhite,
      textAlign: "center",
      marginTop: Padding.padding_24,
      marginBottom: Padding.padding_16,
    },
    leaderboardRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: Padding.padding_12,
      borderBottomWidth: 1,
      borderBottomColor: colors.colorGray400,
    },
    rank: {
      fontSize: FontSize.fs_14,
      fontFamily: FontFamily.interBold,
      fontWeight: "700",
      color: colors.colorWhite,
      width: 35,
    },
    identifier: {
      fontSize: FontSize.fs_16,
      fontFamily: FontFamily.interBold,
      fontWeight: "700",
      color: colors.colorWhite,
      width: 70,
      letterSpacing: 1,
    },
    username: {
      fontSize: FontSize.fs_14,
      fontFamily: FontFamily.interRegular,
      color: colors.colorWhite,
      flex: 1,
    },
    points: {
      fontSize: FontSize.fs_14,
      fontFamily: FontFamily.interRegular,
      color: colors.colorWhite,
      textAlign: "right",
    },
  }), [colors]);

  if (!team && !loading) {
    return (
      <View style={dynamicStyles.container}>
        <Header
          leftButton={
            <Pressable onPress={() => navigation.goBack()}>
              <ChevronLeft size={24} color={colors.colorWhite} />
            </Pressable>
          }
          centerContent={<Text style={dynamicStyles.teamTitle}>Team not found</Text>}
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
      <View style={staticStyles.podiumContainer}>
        {/* 2ème place - Gauche */}
        <View style={[staticStyles.podiumItem, staticStyles.podiumItemSecond]}>
          <Text style={dynamicStyles.podiumRank}>2</Text>
          <Ionicons
            name="triangle"
            size={20}
            color="#FF8700"
            style={staticStyles.podiumIcon}
          />
          <View
            style={[
              dynamicStyles.avatarContainer,
              staticStyles.avatarContainerSecond,
              { backgroundColor: top3[1].avatarColor || colors.colorGray400 },
            ]}
          >
            <Text style={dynamicStyles.avatarInitial}>
              {top3[1].identifier.charAt(0)}
            </Text>
          </View>
          <Text style={dynamicStyles.podiumIdentifier}>{top3[1].identifier}</Text>
        </View>

        {/* 1ère place - Centre */}
        <View style={[staticStyles.podiumItem, staticStyles.podiumItemFirst]}>
          <Text style={dynamicStyles.podiumRank}>1</Text>
          <Ionicons
            name="trophy"
            size={28}
            color="#FFD700"
            style={staticStyles.podiumIcon}
          />
          <View
            style={[
              dynamicStyles.avatarContainer,
              staticStyles.avatarContainerFirst,
              { backgroundColor: top3[0].avatarColor || colors.colorGray400 },
            ]}
          >
            <Text style={dynamicStyles.avatarInitial}>
              {top3[0].identifier.charAt(0)}
            </Text>
          </View>
          <Text style={dynamicStyles.podiumIdentifier}>{top3[0].identifier}</Text>
        </View>

        {/* 3ème place - Droite */}
        <View style={[staticStyles.podiumItem, staticStyles.podiumItemThird]}>
          <Text style={dynamicStyles.podiumRank}>3</Text>
          <Ionicons
            name="caret-down"
            size={20}
            color={colors.colorWhite}
            style={staticStyles.podiumIcon}
          />
          <View
            style={[
              dynamicStyles.avatarContainer,
              staticStyles.avatarContainerThird,
              { backgroundColor: top3[2].avatarColor || colors.colorGray400 },
            ]}
          >
            <Text style={dynamicStyles.avatarInitial}>
              {top3[2].identifier.charAt(0)}
            </Text>
          </View>
          <Text style={dynamicStyles.podiumIdentifier}>{top3[2].identifier}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={dynamicStyles.container}>
      <Header
        leftButton={
          <Pressable onPress={() => navigation.goBack()}>
            <ChevronLeft size={24} color={colors.colorWhite} />
          </Pressable>
        }
        centerContent={
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text style={dynamicStyles.teamTitle}>{team?.name || "Loading..."}</Text>
          </View>
        }
      />
      <View style={[dynamicStyles.tabsWrapper, { top: headerHeight }]}>
        <View style={staticStyles.tabsContainer}>
          <Pressable
            style={[staticStyles.tab, period === "today" && dynamicStyles.tabActive]}
            onPress={() => setPeriod("today")}
          >
            <Text
              style={[
                dynamicStyles.tabText,
                period === "today" && dynamicStyles.tabTextActive,
              ]}
            >
              Aujourd'hui
            </Text>
          </Pressable>
          <Pressable
            style={[staticStyles.tab, period === "week" && dynamicStyles.tabActive]}
            onPress={() => setPeriod("week")}
          >
            <Text
              style={[
                dynamicStyles.tabText,
                period === "week" && dynamicStyles.tabTextActive,
              ]}
            >
              Semaine
            </Text>
          </Pressable>
          <Pressable
            style={[staticStyles.tab, period === "month" && dynamicStyles.tabActive]}
            onPress={() => setPeriod("month")}
          >
            <Text
              style={[
                dynamicStyles.tabText,
                period === "month" && dynamicStyles.tabTextActive,
              ]}
            >
              Mois
            </Text>
          </Pressable>
        </View>
      </View>
      <View style={[staticStyles.content, { marginTop: 50 }]}>
        <ScrollView
          style={staticStyles.scrollView}
          contentContainerStyle={staticStyles.scrollContent}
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
          {renderTop3Podium()}

          <Text style={dynamicStyles.leaderboardTitle}>Classement</Text>

          <View style={staticStyles.leaderboardList}>
            {members.map((member, index) => {
              const points =
                period === "today"
                  ? member.todayPoints
                  : period === "week"
                  ? member.weekPoints
                  : member.monthPoints;
              return (
                <View key={member.id} style={dynamicStyles.leaderboardRow}>
                  <Text style={dynamicStyles.rank}>{index + 1}</Text>
                  <Text style={dynamicStyles.identifier}>{member.identifier}</Text>
                  <Text style={dynamicStyles.username}>{member.username}</Text>
                  <Text style={dynamicStyles.points}>{formatPoints(points)}</Text>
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

const staticStyles = StyleSheet.create({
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
  podiumIcon: {
    marginBottom: Padding.padding_8,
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
  leaderboardList: {
    paddingHorizontal: Padding.padding_16,
  },
});

export default LeaderboardScreen;
