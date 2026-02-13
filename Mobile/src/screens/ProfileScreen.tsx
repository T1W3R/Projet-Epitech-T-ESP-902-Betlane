import * as React from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  Text,
  Pressable,
  TextInput,
  Button,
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
import { useAuth } from "../store/auth/AuthContext";
import { db } from "../services/dbClient";
import { CompositeNavigationProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";

type ProfileScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList>,
  NativeStackNavigationProp<RootStackParamList>
>;

const loadProfileData = async (
  userId: string,
  setDisplayName: (v: string) => void,
  setFavoriteTeam: (v: string) => void,
  setAvatarUrl: (v: string) => void
) => {
  const { data } = await db.query<{
    display_name?: string;
    favorite_team?: string;
    avatar_url?: string;
  }>(
    `/data/profiles?id=eq.${userId}&select=display_name,favorite_team,avatar_url&single=true`,
  );
  setDisplayName(data?.display_name || "");
  setFavoriteTeam(data?.favorite_team || "");
  setAvatarUrl(data?.avatar_url || "");
};

const ProfileScreen = () => {
  const navigation = useNavigation<ProfileScreenNavigationProp>();
  const { user, signOut } = useAuth();
  const headerHeight = useHeaderHeight();
  const [displayName, setDisplayName] = React.useState("");
  const [favoriteTeam, setFavoriteTeam] = React.useState("");
  const [avatarUrl, setAvatarUrl] = React.useState("");
  const [refreshing, setRefreshing] = React.useState(false);

  React.useEffect(() => {
    if (user?.id) {
      loadProfileData(user.id, setDisplayName, setFavoriteTeam, setAvatarUrl);
    }
  }, [user?.id]);

  const onRefresh = React.useCallback(async () => {
    if (!user?.id) return;
    setRefreshing(true);
    await loadProfileData(user.id, setDisplayName, setFavoriteTeam, setAvatarUrl);
    setRefreshing(false);
  }, [user?.id]);

  const onSave = React.useCallback(async () => {
    if (!user?.id) return;
    await db.from("profiles").upsert({
      id: user.id,
      display_name: displayName,
      favorite_team: favoriteTeam,
      avatar_url: avatarUrl,
    });
  }, [user?.id, displayName, favoriteTeam, avatarUrl]);

  const headerInitial = (displayName || user?.email || "")
    .charAt(0)
    .toUpperCase();
  const headerName = displayName || user?.email || "";
  const headerSub = user?.email || "";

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
          <View style={styles.profileHeader}>
            <View
              style={[
                styles.avatarContainer,
                { backgroundColor: Color.colorGray300 },
              ]}
            >
              <Text style={styles.avatarText}>{headerInitial}</Text>
            </View>
            <Text style={styles.username}>{headerName}</Text>
            <Text style={styles.identifier}>{headerSub}</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mon profil</Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Nom affiché"
              style={styles.input}
            />
            <TextInput
              value={favoriteTeam}
              onChangeText={setFavoriteTeam}
              placeholder="Écurie préférée"
              style={styles.input}
            />
            <TextInput
              value={avatarUrl}
              onChangeText={setAvatarUrl}
              placeholder="Avatar URL"
              style={styles.input}
            />
            <Button title="Enregistrer" onPress={onSave} />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mon écurie</Text>
            <View style={styles.card}>
              <View style={styles.cardRow}>
                <View
                  style={[
                    styles.teamColorBadge,
                    {
                      backgroundColor: Color.colorGray400,
                    },
                  ]}
                />
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>
                    {favoriteTeam || "Aucune écurie"}
                  </Text>
                  <Text style={styles.cardSubtitle}>
                    {favoriteTeam
                      ? "Écurie préférée"
                      : "Définissez votre écurie préférée"}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={Color.colorGray500}
                />
              </View>
            </View>
            <View style={styles.card}>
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
            </View>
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

          <Pressable style={styles.logoutButton} onPress={signOut}>
            <Text style={styles.logoutText}>Déconnexion</Text>
          </Pressable>
        </View>
      </ScrollView>
      <CustomRefreshLoader refreshing={refreshing} />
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
  input: {
    backgroundColor: Color.colorGray200,
    borderRadius: Border.br_6,
    padding: Padding.padding_16,
    borderWidth: 1,
    borderColor: Color.colorGray400,
    marginBottom: Padding.padding_8,
    color: Color.colorWhite,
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
