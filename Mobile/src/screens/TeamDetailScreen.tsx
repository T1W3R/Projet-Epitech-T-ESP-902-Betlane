import * as React from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import Header from "../components/Header";
import TeamTabs from "../components/TeamTabs";
import TeamRanking from "../components/TeamRanking";
import TeamChat from "../components/TeamChat";
import JoinGroupQRModal from "../components/JoinGroupQRModal";
import { FontFamily, FontSize } from "../../GlobalStyles";
import { useHeaderHeight } from "../utils/responsive";

import { mockTeams } from "../../src/data/mockData";
import { useF1SeasonData } from "../hooks/useF1SeasonData";
import { ChevronLeft, Trophy } from "lucide-react-native";
import { getTeamById } from "../services/teamService";
import { Image } from "expo-image";
import { getTeamLogoSource } from "../utils/teamLogos";
import { setLastReadAt } from "../utils/teamUnreadStorage";
import { useTheme } from "../store/theme/ThemeContext";

type TeamDetailScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  "TeamDetail"
>;

const TeamDetailScreen = () => {
  const navigation = useNavigation<TeamDetailScreenNavigationProp>();
  const route = useRoute();
  const { teamId } = route.params as { teamId: string };
  const headerHeight = useHeaderHeight();
  const { getQualifyingDriversByTeam, qualifyingDrivers } = useF1SeasonData();
  const { colors } = useTheme();

  const [activeTab, setActiveTab] = React.useState<"ranking" | "conversation">(
    "ranking"
  );
  const [qrModalVisible, setQrModalVisible] = React.useState(false);

  React.useEffect(() => {
    if (activeTab === "conversation") {
      setLastReadAt(teamId, Date.now());
    }
  }, [activeTab, teamId]);

  const [team, setTeam] = React.useState<any | null>(null);
  React.useEffect(() => {
    const local = mockTeams.find((t) => t.id === teamId);
    if (local) {
      setTeam(local);
      return;
    }
    let active = true;
    getTeamById(teamId).then((t) => {
      if (!active) return;
      setTeam(t as any);
    });
    return () => {
      active = false;
    };
  }, [teamId]);

  const drivers = React.useMemo(
    () => getQualifyingDriversByTeam(teamId, (team as any)?.logo_id),
    [getQualifyingDriversByTeam, teamId, team]
  );
  const teamLogoSource = team ? getTeamLogoSource((team as any).logo_id) : null;

  const dynamicStyles = React.useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.colorGray100,
    },
    teamTitleText: {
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
  }), [colors]);

  if (!team) return <View style={dynamicStyles.container} />;

  return (
    <View style={dynamicStyles.container}>
      <Header
        leftButton={
          <Pressable onPress={() => navigation.goBack()}>
            <ChevronLeft size={24} color={colors.colorWhite} />
          </Pressable>
        }
        centerContent={
          <Pressable
            onPress={() => setQrModalVisible(true)}
            style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
          >
            {teamLogoSource && (
              <Image
                source={teamLogoSource}
                style={{ width: 28, height: 21 }}
                contentFit="contain"
              />
            )}
            <Text style={dynamicStyles.teamTitleText}>{(team as any).name}</Text>
          </Pressable>
        }
        rightButton={
          <Pressable
            onPress={() =>
              navigation.navigate("Leaderboard", { teamId: teamId } as {
                teamId: string;
              })
            }
          >
            <Trophy size={24} color={colors.colorWhite} />
          </Pressable>
        }
      />
      <View style={[dynamicStyles.tabsWrapper, { top: headerHeight }]}>
        <TeamTabs activeTab={activeTab} onTabChange={setActiveTab} />
      </View>
      <KeyboardAvoidingView
        style={[staticStyles.content, { marginTop: 50 }]}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        {activeTab === "ranking" ? (
          <TeamRanking
            drivers={drivers}
            allDrivers={qualifyingDrivers}
            teamId={teamId}
          />
        ) : (
          <TeamChat messages={[]} teamId={teamId} />
        )}
      </KeyboardAvoidingView>
      <JoinGroupQRModal
        visible={qrModalVisible}
        onClose={() => setQrModalVisible(false)}
        teamId={teamId}
        teamName={(team as any)?.name}
      />
    </View>
  );
};

const staticStyles = StyleSheet.create({
  content: {
    flex: 1,
  },
});

export default TeamDetailScreen;
