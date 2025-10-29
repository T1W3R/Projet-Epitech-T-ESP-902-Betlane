import * as React from "react";
import { StyleSheet, View, Text, Pressable } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import Header from "../components/Header";
import TeamTabs from "../components/TeamTabs";
import TeamRanking from "../components/TeamRanking";
import TeamChat from "../components/TeamChat";
import { Color, FontFamily, FontSize, Width, Height } from "../../GlobalStyles";

import {
  mockTeams,
  getQualifyingDriversByTeam,
  getChatMessagesByTeam,
  qualifyingDrivers,
} from "../../src/data/mockData";
import { ChevronLeft, Trophy } from "lucide-react-native";

type TeamDetailScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  "TeamDetail"
>;

const TeamDetailScreen = () => {
  const navigation = useNavigation<TeamDetailScreenNavigationProp>();
  const route = useRoute();
  const { teamId } = route.params as { teamId: string };

  const [activeTab, setActiveTab] = React.useState<"ranking" | "conversation">(
    "ranking"
  );

  const team = mockTeams.find((t) => t.id === teamId);
  const drivers = getQualifyingDriversByTeam(teamId);
  const messages = getChatMessagesByTeam(teamId);

  if (!team) {
    return null;
  }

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
            <Text style={styles.teamTitleText}>{team.name}</Text>
          </View>
        }
        rightButton={
          <Pressable
            onPress={() =>
              navigation.navigate("Leaderboard", { teamId: teamId } as {
                teamId: string;
              })
            }
          >
            <Trophy size={24} color={Color.colorWhite} />
          </Pressable>
        }
      />
      <View style={styles.tabsWrapper}>
        <TeamTabs activeTab={activeTab} onTabChange={setActiveTab} />
      </View>
      <View style={styles.content}>
        {activeTab === "ranking" ? (
          <TeamRanking drivers={drivers} allDrivers={qualifyingDrivers} />
        ) : (
          <TeamChat messages={messages} teamId={teamId} />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Color.colorGray100,
  },
  teamTitleText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.undefined,
    fontWeight: "700",
    textAlign: "center",
    color: Color.colorWhite,
  },
  tabsWrapper: {
    position: "absolute",
    top: Height.height_113,
    left: 0,
    right: 0,
    zIndex: 998,
    backgroundColor: Color.colorGray300,
  },
  content: {
    flex: 1,
    marginTop: Height.height_113 + 50,
  },
});

export default TeamDetailScreen;
