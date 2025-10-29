import * as React from "react";
import { ScrollView, StyleSheet, View, Text, Pressable } from "react-native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { TabParamList } from "../types";
import Header from "../components/Header";
import BottomNavigation from "../components/BottomNavigation";
import {
  Color,
  FontFamily,
  FontSize,
  Width,
  Padding,
  Border,
} from "../../GlobalStyles";
import { Ionicons } from "@expo/vector-icons";
import { mockTeams, teamMembers } from "../../src/data/mockData";
import { CompositeNavigationProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";

type ProfileScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList>,
  NativeStackNavigationProp<RootStackParamList>
>;

const ProfileScreen = () => {
  const navigation = useNavigation<ProfileScreenNavigationProp>();

  const currentUserId = "user1";
  const currentUserTeamId = "1";
  const userData = teamMembers[currentUserTeamId]?.find(
    (m) => m.id === currentUserId
  ) || {
    username: "hbrs_",
    identifier: "BAR",
    avatarColor: "#D11C20",
  };
  const currentTeam = mockTeams.find((t) => t.id === currentUserTeamId);

  return (
    <View style={styles.container}>
      <Header
        centerContent={
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text style={styles.title}>Profil</Text>
          </View>
        }
      />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <View style={styles.profileHeader}>
            <View
              style={[
                styles.avatarContainer,
                { backgroundColor: userData.avatarColor || Color.colorGray400 },
              ]}
            >
              <Text style={styles.avatarText}>
                {userData.identifier.charAt(0)}
              </Text>
            </View>
            <Text style={styles.username}>{userData.username}</Text>
            <Text style={styles.identifier}>@{userData.identifier}</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mon écurie</Text>
            <Pressable
              style={styles.card}
              onPress={() =>
                navigation.navigate("TeamDetail", {
                  teamId: currentUserTeamId,
                })
              }
            >
              <View style={styles.cardRow}>
                <View
                  style={[
                    styles.teamColorBadge,
                    {
                      backgroundColor: currentTeam?.color || Color.colorGray400,
                    },
                  ]}
                />
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>
                    {currentTeam?.name || "Aucune écurie"}
                  </Text>
                  <Text style={styles.cardSubtitle}>
                    {currentTeam?.description || ""}
                  </Text>
                  <Text style={styles.cardSubtitle}>
                    {currentTeam?.members || 0} membres
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={Color.colorGray500}
                />
              </View>
            </Pressable>
            <Pressable
              style={styles.card}
              onPress={() =>
                navigation.navigate("Leaderboard", {
                  teamId: currentUserTeamId,
                })
              }
            >
              <View style={styles.cardRow}>
                <Ionicons name="trophy" size={24} color={Color.colorGold} />
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>Classement de l'écurie</Text>
                  <Text style={styles.cardSubtitle}>
                    Voir le classement complet
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={Color.colorGray500}
                />
              </View>
            </Pressable>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Paramètres</Text>
            <Pressable style={styles.menuItem}>
              <Ionicons
                name="notifications-outline"
                size={24}
                color={Color.colorWhite}
              />
              <Text style={styles.menuItemText}>Notifications</Text>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={Color.colorGray500}
              />
            </Pressable>
            <Pressable style={styles.menuItem}>
              <Ionicons
                name="language-outline"
                size={24}
                color={Color.colorWhite}
              />
              <Text style={styles.menuItemText}>Langue</Text>
              <Text style={styles.menuItemValue}>Français</Text>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={Color.colorGray500}
              />
            </Pressable>
            <Pressable style={styles.menuItem}>
              <Ionicons
                name="moon-outline"
                size={24}
                color={Color.colorWhite}
              />
              <Text style={styles.menuItemText}>Thème</Text>
              <Text style={styles.menuItemValue}>Sombre</Text>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={Color.colorGray500}
              />
            </Pressable>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>À propos</Text>
            <Pressable style={styles.menuItem}>
              <Ionicons
                name="help-circle-outline"
                size={24}
                color={Color.colorWhite}
              />
              <Text style={styles.menuItemText}>Aide</Text>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={Color.colorGray500}
              />
            </Pressable>
            <Pressable style={styles.menuItem}>
              <Ionicons
                name="document-text-outline"
                size={24}
                color={Color.colorWhite}
              />
              <Text style={styles.menuItemText}>Conditions d'utilisation</Text>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={Color.colorGray500}
              />
            </Pressable>
            <Pressable style={styles.menuItem}>
              <Ionicons
                name="shield-checkmark-outline"
                size={24}
                color={Color.colorWhite}
              />
              <Text style={styles.menuItemText}>
                Politique de confidentialité
              </Text>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={Color.colorGray500}
              />
            </Pressable>
          </View>

          <Pressable style={styles.logoutButton}>
            <Text style={styles.logoutText}>Déconnexion</Text>
          </Pressable>
        </View>
      </ScrollView>
      <View style={styles.navbarContainer}>
        <BottomNavigation activeIcon={3} />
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
    paddingTop: 125,
    paddingBottom: 100,
    paddingHorizontal: Padding.padding_16,
  },
  content: {
    gap: Padding.padding_24,
  },
  title: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    textAlign: "center",
    color: Color.colorWhite,
  },
  profileHeader: {
    alignItems: "center",
    paddingVertical: Padding.padding_24,
    gap: Padding.padding_12,
  },
  avatarContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Color.colorGray300,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: Color.colorGray400,
  },
  avatarText: {
    fontSize: FontSize.fs_30,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
  },
  username: {
    fontSize: FontSize.fs_24,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
  },
  identifier: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
  },
  section: {
    gap: Padding.padding_8,
  },
  sectionTitle: {
    fontSize: FontSize.fs_20,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
    marginBottom: Padding.padding_8,
  },
  card: {
    backgroundColor: Color.colorGray200,
    borderRadius: Border.br_6,
    padding: Padding.padding_16,
    borderWidth: 1,
    borderColor: Color.colorGray400,
    marginBottom: Padding.padding_8,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_12,
  },
  teamColorBadge: {
    width: 40,
    height: 40,
    borderRadius: Border.br_6,
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
    marginBottom: Padding.padding_2,
  },
  cardSubtitle: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Color.colorGray200,
    borderRadius: Border.br_6,
    padding: Padding.padding_16,
    borderWidth: 1,
    borderColor: Color.colorGray400,
    gap: Padding.padding_12,
  },
  menuItemText: {
    flex: 1,
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
  },
  menuItemValue: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
    marginRight: Padding.padding_4,
  },
  logoutButton: {
    backgroundColor: Color.colorGray200,
    borderRadius: Border.br_6,
    padding: Padding.padding_16,
    alignItems: "center",
    marginTop: Padding.padding_8,
    borderWidth: 1,
    borderColor: "#D11C20",
  },
  logoutText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: "#D11C20",
  },
  navbarContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
});

export default ProfileScreen;
