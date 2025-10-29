import * as React from "react";
import { ScrollView, StyleSheet, View, Text } from "react-native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { CompositeNavigationProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { TabParamList, RootStackParamList } from "../types";
import Header from "../components/Header";
import TeamCard from "../components/TeamCard";
import BottomNavigation from "../components/BottomNavigation";
import { Color, FontFamily, FontSize, Width } from "../../GlobalStyles";
import { mockTeams, Team } from "../../src/data/mockData";
import { Plus } from "lucide-react-native";

type TeamsScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList>,
  NativeStackNavigationProp<RootStackParamList>
>;

const TeamsScreen = () => {
  const navigation = useNavigation<TeamsScreenNavigationProp>();

  return (
    <View style={styles.container}>
      <Header
        centerContent={
          <View>
            <Text style={styles.ecuriesTitleText}>Ecuries</Text>
          </View>
        }
        rightButton={<Plus size={24} color={Color.colorWhite} />}
      />
      <ScrollView
        style={styles.teamsScreen}
        contentContainerStyle={styles.teamsScreenScrollViewContent}
      >
        <View style={styles.teamsList}>
          {mockTeams.map((team, index) => (
            <TeamCard
              key={team.id}
              onComponent2Press={() => {
                navigation.navigate("TeamDetail", { teamId: team.id });
              }}
              showImage1Icon={index % 2 === 0}
              name1={team.name}
              desc={team.description}
              frameViewBackgroundColor={team.color}
              rectangleViewBackgroundColor={team.color}
            />
          ))}
        </View>
      </ScrollView>
      <View style={styles.navbarContainer}>
        <BottomNavigation activeIcon={1} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Color.colorGray100,
  },
  teamsScreenScrollViewContent: {
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 14,
    paddingTop: 125,
    paddingBottom: 100,
    paddingHorizontal: 14,
  },
  teamsScreen: {
    flex: 1,
  },
  headerCenterContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  ecuriesTitleText: {
    fontSize: FontSize.fs_17,
    fontFamily: FontFamily.undefined,
    fontWeight: "700",
    textAlign: "center",
    color: Color.colorWhite,
    letterSpacing: 1.2,
  },
  navbarContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  teamsList: {
    width: "100%",
    maxWidth: Width.width_366,
    paddingBottom: 20,
    gap: 14,
  },
});

export default TeamsScreen;
