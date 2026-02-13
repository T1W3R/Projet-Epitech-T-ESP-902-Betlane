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
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { CompositeNavigationProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { TabParamList, RootStackParamList } from "../types";
import Header from "../components/Header";
import TeamCard from "../components/TeamCard";
import JoinGroupQRModal from "../components/JoinGroupQRModal";
import BottomNavigation from "../components/BottomNavigation";
import CustomRefreshLoader from "../components/CustomRefreshLoader";
import { Color, FontFamily, FontSize } from "../../GlobalStyles";
import { useHeaderHeight } from "../utils/responsive";
import { Team } from "../../src/data/mockData";
import { useUserTeams } from "../hooks/useUserTeams";
import { useTeamUnreadBadges } from "../hooks/useTeamUnreadBadges";
import { Plus, QrCode } from "lucide-react-native";

type TeamsScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList>,
  NativeStackNavigationProp<RootStackParamList>
>;

const TeamsScreen = () => {
  const navigation = useNavigation<TeamsScreenNavigationProp>();
  const { teams, refresh } = useUserTeams();
  const { unreadMap, refreshUnread } = useTeamUnreadBadges(teams.map((t) => t.id));
  const headerHeight = useHeaderHeight();
  const [qrModalTeam, setQrModalTeam] = React.useState<{ id: string; name?: string } | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await refresh();
    refreshUnread();
    setRefreshing(false);
  }, [refresh, refreshUnread]);

  // Rafraîchir la liste quand l'écran devient visible (ex. après création d'un groupe)
  useFocusEffect(
    React.useCallback(() => {
      refresh();
      refreshUnread();
    }, [refresh, refreshUnread]),
  );

  return (
    <View style={styles.container}>
      <Header
        leftButton={
          <Pressable onPress={() => navigation.navigate("QRScanner")}>
            <QrCode size={24} color={Color.colorWhite} />
          </Pressable>
        }
        centerContent={
          <View>
            <Text style={styles.ecuriesTitleText}>Ecuries</Text>
          </View>
        }
        rightButton={
          <Pressable onPress={() => navigation.navigate("CreateTeam")}>
            <Plus size={24} color={Color.colorWhite} />
          </Pressable>
        }
      />
      <ScrollView
        style={styles.teamsScreen}
        contentContainerStyle={[
          styles.teamsScreenScrollViewContent,
          styles.scrollContentGrow,
          { paddingTop: headerHeight + 12 },
        ]}
        showsVerticalScrollIndicator={false}
        overScrollMode="always"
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
        <View style={styles.teamsList}>
          {teams.map((team, index) => (
            <TeamCard
              key={team.id}
              onComponent2Press={() => {
                navigation.navigate("TeamDetail", { teamId: team.id });
              }}
              onNamePress={() => setQrModalTeam({ id: team.id, name: (team as any).name })}
              logoId={(team as any).logo_id}
              showImage1Icon={!(team as any).logo_id && index % 2 === 0}
              name1={(team as any).name}
              desc={(team as any).description || ""}
              frameViewBackgroundColor={"#3A3A3A"}
              rectangleViewBackgroundColor={"#3A3A3A"}
              hasUnread={unreadMap[team.id]}
            />
          ))}
        </View>
      </ScrollView>
      <CustomRefreshLoader refreshing={refreshing} />
      <View style={styles.navbarContainer}>
        <BottomNavigation activeIcon={1} />
      </View>
      {qrModalTeam && (
        <JoinGroupQRModal
          visible={!!qrModalTeam}
          onClose={() => setQrModalTeam(null)}
          teamId={qrModalTeam.id}
          teamName={qrModalTeam.name}
        />
      )}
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
    paddingBottom: 100,
    paddingHorizontal: 14,
  },
  scrollContentGrow: {
    flexGrow: 1,
  },
  teamsScreen: {
    flex: 1,
  },
  headerCenterContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 26,
  },
  ecuriesTitleText: {
    fontSize: FontSize.fs_26,
    fontFamily: FontFamily.ntfGrantBold,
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
    maxWidth: "100%",
    paddingBottom: 20,
    gap: 14,
  },
});

export default TeamsScreen;
