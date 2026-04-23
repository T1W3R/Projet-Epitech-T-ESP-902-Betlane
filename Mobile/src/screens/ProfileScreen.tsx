import * as React from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  Text,
  Pressable,
  TextInput,
  Alert,
  RefreshControl,
  Modal,
  Image,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { CompositeNavigationProp } from "@react-navigation/native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { TabParamList, RootStackParamList } from "../types";
import Header from "../components/Header";
import CustomRefreshLoader from "../components/CustomRefreshLoader";
import BottomNavigation from "../components/BottomNavigation";
import Spinner from "../components/Spinner";
import TermsModal from "../components/TermsModal";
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
import { db, getApiUrl, User } from "../services/dbClient";
import * as ImagePicker from "expo-image-picker";

type ProfileScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList>,
  NativeStackNavigationProp<RootStackParamList>
>;

const F1_TEAMS = [
  { id: "red_bull", name: "Red Bull Racing", color: "#3671C6" },
  { id: "mercedes", name: "Mercedes AMG", color: "#27F4D2" },
  { id: "ferrari", name: "Ferrari", color: "#E8002D" },
  { id: "mclaren", name: "McLaren", color: "#FF8700" },
  { id: "aston_martin", name: "Aston Martin", color: "#229971" },
  { id: "alpine", name: "Alpine", color: "#FF87BC" },
  { id: "williams", name: "Williams", color: "#64C4FF" },
  { id: "rb", name: "Racing Bulls", color: "#6692FF" },
  { id: "haas", name: "Haas F1 Team", color: "#B6BABD" },
  { id: "sauber", name: "Sauber / Audi", color: "#52E252" },
];

// ─── Section card wrapper ─────────────────────────────────
const Section = ({
  title,
  icon,
  children,
}: {
  title: string;
  icon: string;
  children: React.ReactNode;
}) => (
  <View style={s.section}>
    <View style={s.sectionHeader}>
      <Ionicons name={icon as any} size={18} color={Color.colorGold} />
      <Text style={s.sectionTitle}>{title}</Text>
    </View>
    <View style={s.sectionBody}>{children}</View>
  </View>
);

// ─── Editable row ─────────────────────────────────────────
const FieldRow = ({
  label,
  value,
  icon,
  onPress,
  placeholder,
}: {
  label: string;
  value: string;
  icon: string;
  onPress: () => void;
  placeholder?: string;
}) => (
  <Pressable style={s.fieldRow} onPress={onPress}>
    <Ionicons name={icon as any} size={20} color={Color.colorWhitesmoke} />
    <View style={s.fieldInfo}>
      <Text style={s.fieldLabel}>{label}</Text>
      <Text
        style={[s.fieldValue, !value && { color: "rgba(255,255,255,0.3)" }]}
        numberOfLines={1}
      >
        {value || placeholder || "Non défini"}
      </Text>
    </View>
    <Ionicons name="chevron-forward" size={18} color={Color.colorGray500} />
  </Pressable>
);

// ─── Bottom‑sheet style modal ────────────────────────────
const EditModal = ({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) => (
  <Modal
    visible={visible}
    animationType="slide"
    transparent
    onRequestClose={onClose}
  >
    <Pressable style={s.modalOverlay} onPress={onClose} />
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={s.modalContainer}
    >
      <View style={s.modalContent}>
        <View style={s.modalHandle} />
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={24} color={Color.colorWhitesmoke} />
          </Pressable>
        </View>
        {children}
      </View>
    </KeyboardAvoidingView>
  </Modal>
);

// ─── Main component ──────────────────────────────────────
const ProfileScreen = () => {
  const navigation = useNavigation<ProfileScreenNavigationProp>();
  const { user, signOut, updateSession } = useAuth();
  const headerHeight = useHeaderHeight();

  // profile state
  const [displayName, setDisplayName] = React.useState("");
  const [favoriteTeam, setFavoriteTeam] = React.useState("");
  const [avatarUrl, setAvatarUrl] = React.useState("");
  const [refreshing, setRefreshing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [showTerms, setShowTerms] = React.useState(false);

  // modal state
  const [modal, setModal] = React.useState<
    null | "name" | "email" | "password" | "team" | "avatar"
  >(null);

  // temp form values inside modals
  const [tmpName, setTmpName] = React.useState("");
  const [tmpEmail, setTmpEmail] = React.useState("");
  const [tmpEmailPwd, setTmpEmailPwd] = React.useState("");
  const [curPwd, setCurPwd] = React.useState("");
  const [newPwd, setNewPwd] = React.useState("");
  const [confirmPwd, setConfirmPwd] = React.useState("");
  const [showEmailPwd, setShowEmailPwd] = React.useState(false);
  const [showCurPwd, setShowCurPwd] = React.useState(false);
  const [showNewPwd, setShowNewPwd] = React.useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = React.useState(false);

  // ─── Load profile ──────────────────────────────────────
  const loadProfile = React.useCallback(async () => {
    if (!user?.id) return;
    const { data } = await db.query<{
      display_name?: string;
      favorite_team?: string;
      avatar_url?: string;
    }>(
      `/data/profiles?id=eq.${user.id}&select=display_name,favorite_team,avatar_url&single=true`,
    );
    setDisplayName(data?.display_name || "");
    setFavoriteTeam(data?.favorite_team || "");
    setAvatarUrl(data?.avatar_url || "");
  }, [user?.id]);

  React.useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await loadProfile();
    setRefreshing(false);
  }, [loadProfile]);

  // ─── Save profile field ────────────────────────────────
  const saveProfile = async (fields: Record<string, string>) => {
    if (!user?.id) return;
    setSaving(true);
    try {
      await db.from("profiles").upsert({ id: user.id, ...fields });
      await loadProfile();
      Alert.alert("Enregistré", "Profil mis à jour avec succès");
    } catch {
      Alert.alert("Erreur", "Impossible de sauvegarder");
    } finally {
      setSaving(false);
    }
  };

  // ─── Save display name ─────────────────────────────────
  const handleSaveName = async () => {
    if (!tmpName.trim()) {
      Alert.alert("Erreur", "Le nom ne peut pas être vide");
      return;
    }
    await saveProfile({ display_name: tmpName.trim() });
    setModal(null);
  };

  // ─── Change email ──────────────────────────────────────
  const handleChangeEmail = async () => {
    if (!tmpEmail.trim() || !tmpEmailPwd) {
      Alert.alert("Erreur", "Remplissez tous les champs");
      return;
    }
    setSaving(true);
    try {
      const { data, error } = await db.query<{
        user: User;
        token: string;
      }>("/auth/change-email", {
        method: "POST",
        body: JSON.stringify({
          newEmail: tmpEmail.trim(),
          password: tmpEmailPwd,
        }),
      });
      if (error) {
        Alert.alert("Erreur", error);
        return;
      }
      if (!user) return;

      const newEmail = data?.user?.email?.trim() || tmpEmail.trim();
      const merged: User = {
        ...user,
        ...(data?.user ?? {}),
        email: newEmail,
      };
      try {
        await updateSession(merged, data?.token);
      } catch {
        Alert.alert("Erreur", "Session invalide après changement d'email");
        return;
      }
      Alert.alert("Enregistré", "Email mis à jour");
      setModal(null);
      setTmpEmailPwd("");
      await loadProfile();
    } catch {
      Alert.alert("Erreur", "Impossible de changer l'email");
    } finally {
      setSaving(false);
    }
  };

  // ─── Change password ───────────────────────────────────
  const handleChangePassword = async () => {
    if (!curPwd || !newPwd || !confirmPwd) {
      Alert.alert("Erreur", "Remplissez tous les champs");
      return;
    }
    if (newPwd !== confirmPwd) {
      Alert.alert("Erreur", "Les mots de passe ne correspondent pas");
      return;
    }
    if (newPwd.length < 6) {
      Alert.alert(
        "Erreur",
        "Le mot de passe doit contenir au moins 6 caractères",
      );
      return;
    }
    setSaving(true);
    try {
      const { error } = await db.query("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: curPwd,
          newPassword: newPwd,
        }),
      });
      if (error) {
        Alert.alert("Erreur", error);
        return;
      }
      Alert.alert("Enregistré", "Mot de passe mis à jour");
      setModal(null);
      setCurPwd("");
      setNewPwd("");
      setConfirmPwd("");
    } catch {
      Alert.alert("Erreur", "Impossible de changer le mot de passe");
    } finally {
      setSaving(false);
    }
  };

  // ─── Pick avatar image ─────────────────────────────────
  const pickImage = async (source: "camera" | "library") => {
    try {
      let result: ImagePicker.ImagePickerResult;
      if (source === "camera") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert("Permission refusée", "Autorisez l'accès à la caméra");
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
        });
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert("Permission refusée", "Autorisez l'accès à la galerie");
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
        });
      }
      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      setSaving(true);
      setModal(null);

      // Upload to backend
      const formData = new FormData();
      const ext = asset.uri.split(".").pop() || "jpg";
      formData.append("image", {
        uri: asset.uri,
        name: `avatar.${ext}`,
        type: `image/${ext}`,
      } as any);

      const token = db.getToken();
      const apiUrl = getApiUrl();
      const res = await fetch(`${apiUrl}/upload/image`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const json = await res.json();
      if (json.url) {
        const fullUrl = `${apiUrl}${json.url}`;
        await saveProfile({ avatar_url: fullUrl });
      } else {
        Alert.alert("Erreur", "Upload échoué");
      }
    } catch (err: any) {
      Alert.alert("Erreur", err?.message || "Upload échoué");
    } finally {
      setSaving(false);
    }
  };

  // ─── Select favorite team ──────────────────────────────
  const handleSelectTeam = async (teamName: string) => {
    await saveProfile({ favorite_team: teamName });
    setModal(null);
  };

  // ─── Computed ──────────────────────────────────────────
  const initial = (displayName || user?.email || "?").charAt(0).toUpperCase();
  const headerName = displayName || "Utilisateur";
  const headerEmail = user?.email || "";
  const selectedTeam = F1_TEAMS.find((t) => t.name === favoriteTeam);

  // ─── Render ────────────────────────────────────────────
  return (
    <View style={s.container}>
      <Header centerContent={<Text style={s.headerTitle}>Profil</Text>} />

      <ScrollView
        style={s.scrollView}
        contentContainerStyle={[
          s.scrollContent,
          { paddingTop: headerHeight + 12 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="transparent"
            colors={["transparent"]}
            progressBackgroundColor="transparent"
            progressViewOffset={headerHeight}
          />
        }
      >
        {/* ─── Avatar + Name Card ─── */}
        <Pressable
          style={s.profileCard}
          onPress={() => {
            setModal("avatar");
          }}
        >
          <View style={s.avatarWrapper}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={s.avatar} />
            ) : (
              <View style={[s.avatar, s.avatarPlaceholder]}>
                <Text style={s.avatarInitial}>{initial}</Text>
              </View>
            )}
            <View style={s.cameraBadge}>
              <Ionicons name="camera" size={14} color={Color.colorWhite} />
            </View>
          </View>
          <View style={s.profileInfo}>
            <Text style={s.profileName}>{headerName}</Text>
            <Text style={s.profileEmail}>{headerEmail}</Text>
            {selectedTeam && (
              <View style={s.teamBadge}>
                <View
                  style={[s.teamDot, { backgroundColor: selectedTeam.color }]}
                />
                <Text style={s.teamBadgeText}>{selectedTeam.name}</Text>
              </View>
            )}
          </View>
        </Pressable>

        {/* ─── Personal Info ─── */}
        <Section title="Informations personnelles" icon="person-outline">
          <FieldRow
            label="Nom affiché"
            value={displayName}
            icon="text-outline"
            placeholder="Ajouter un nom"
            onPress={() => {
              setTmpName(displayName);
              setModal("name");
            }}
          />
          <FieldRow
            label="Email"
            value={headerEmail}
            icon="mail-outline"
            onPress={() => {
              setTmpEmail(headerEmail);
              setTmpEmailPwd("");
              setModal("email");
            }}
          />
          <FieldRow
            label="Mot de passe"
            value="••••••••"
            icon="lock-closed-outline"
            onPress={() => {
              setCurPwd("");
              setNewPwd("");
              setConfirmPwd("");
              setModal("password");
            }}
          />
        </Section>

        {/* ─── F1 Preferences ─── */}
        <Section title="Préférences F1" icon="flag-outline">
          <FieldRow
            label="Écurie favorite"
            value={favoriteTeam}
            icon="car-sport-outline"
            placeholder="Choisir une écurie"
            onPress={() => setModal("team")}
          />
        </Section>

        {/* ─── Settings ─── */}
        <Section title="Paramètres" icon="settings-outline">
          <Pressable style={s.fieldRow}>
            <Ionicons
              name="notifications-outline"
              size={20}
              color={Color.colorWhitesmoke}
            />
            <View style={s.fieldInfo}>
              <Text style={s.fieldLabel}>Notifications</Text>
              <Text style={s.fieldValue}>Activées</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={Color.colorGray500}
            />
          </Pressable>
          <Pressable style={s.fieldRow}>
            <Ionicons
              name="moon-outline"
              size={20}
              color={Color.colorWhitesmoke}
            />
            <View style={s.fieldInfo}>
              <Text style={s.fieldLabel}>Thème</Text>
              <Text style={s.fieldValue}>Sombre</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={Color.colorGray500}
            />
          </Pressable>
          <Pressable style={s.fieldRow}>
            <Ionicons
              name="language-outline"
              size={20}
              color={Color.colorWhitesmoke}
            />
            <View style={s.fieldInfo}>
              <Text style={s.fieldLabel}>Langue</Text>
              <Text style={s.fieldValue}>Français</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={Color.colorGray500}
            />
          </Pressable>
        </Section>

        {/* ─── About ─── */}
        <Section title="À propos" icon="information-circle-outline">
          <Pressable style={s.fieldRow}>
            <Ionicons
              name="help-circle-outline"
              size={20}
              color={Color.colorWhitesmoke}
            />
            <View style={s.fieldInfo}>
              <Text style={s.fieldLabel}>Aide & FAQ</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={Color.colorGray500}
            />
          </Pressable>
          <Pressable style={s.fieldRow} onPress={() => setShowTerms(true)}>
            <Ionicons
              name="document-text-outline"
              size={20}
              color={Color.colorWhitesmoke}
            />
            <View style={s.fieldInfo}>
              <Text style={s.fieldLabel}>Conditions d'utilisation</Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={Color.colorGray500}
            />
          </Pressable>
        </Section>

        {/* ─── Version ─── */}
        <Text style={s.versionText}>F1 Mates v1.0.0</Text>

        {/* ─── Logout ─── */}
        <Pressable style={s.logoutButton} onPress={signOut}>
          <Ionicons name="log-out-outline" size={20} color="#E53E3E" />
          <Text style={s.logoutText}>Déconnexion</Text>
        </Pressable>

        <View style={{ height: 30 }} />
      </ScrollView>

      <CustomRefreshLoader refreshing={refreshing} />

      {/* ─── Bottom nav ─── */}
      <View style={s.navbarContainer}>
        <BottomNavigation activeIcon={3} />
      </View>

      {/* ═══════════════ MODALS ═══════════════ */}

      {/* ── Edit Name ── */}
      <EditModal
        visible={modal === "name"}
        title="Modifier le nom"
        onClose={() => setModal(null)}
      >
        <TextInput
          value={tmpName}
          onChangeText={setTmpName}
          placeholder="Votre nom affiché"
          placeholderTextColor="rgba(255,255,255,0.3)"
          style={s.modalInput}
          autoFocus
          maxLength={30}
        />
        <Text style={s.modalHint}>{tmpName.length}/30 caractères</Text>
        <Pressable
          style={[s.modalBtn, saving && { opacity: 0.5 }]}
          onPress={handleSaveName}
          disabled={saving}
        >
          {saving ? (
            <Spinner size={22} color="#121214" />
          ) : (
            <Text style={s.modalBtnText}>Enregistrer</Text>
          )}
        </Pressable>
      </EditModal>

      {/* ── Edit Email ── */}
      <EditModal
        visible={modal === "email"}
        title="Modifier l'email"
        onClose={() => {
          setShowEmailPwd(false);
          setModal(null);
        }}
      >
        <TextInput
          value={tmpEmail}
          onChangeText={setTmpEmail}
          placeholder="Nouvel email"
          placeholderTextColor="rgba(255,255,255,0.3)"
          style={s.modalInput}
          keyboardType="email-address"
          autoCapitalize="none"
          autoFocus
        />
        <View style={s.modalPasswordRow}>
          <TextInput
            value={tmpEmailPwd}
            onChangeText={setTmpEmailPwd}
            placeholder="Mot de passe actuel (confirmation)"
            placeholderTextColor="rgba(255,255,255,0.3)"
            style={s.modalPasswordInput}
            secureTextEntry={!showEmailPwd}
          />
          <Pressable
            onPress={() => setShowEmailPwd((v) => !v)}
            hitSlop={8}
            accessibilityLabel={
              showEmailPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"
            }
          >
            <Ionicons
              name={showEmailPwd ? "eye-off-outline" : "eye-outline"}
              size={22}
              color={Color.colorGray500}
            />
          </Pressable>
        </View>
        <Pressable
          style={[s.modalBtn, saving && { opacity: 0.5 }]}
          onPress={handleChangeEmail}
          disabled={saving}
        >
          {saving ? (
            <Spinner size={22} color="#121214" />
          ) : (
            <Text style={s.modalBtnText}>Changer l'email</Text>
          )}
        </Pressable>
      </EditModal>

      {/* ── Change Password ── */}
      <EditModal
        visible={modal === "password"}
        title="Modifier le mot de passe"
        onClose={() => {
          setShowCurPwd(false);
          setShowNewPwd(false);
          setShowConfirmPwd(false);
          setModal(null);
        }}
      >
        <View style={s.modalPasswordRow}>
          <TextInput
            value={curPwd}
            onChangeText={setCurPwd}
            placeholder="Mot de passe actuel"
            placeholderTextColor="rgba(255,255,255,0.3)"
            style={s.modalPasswordInput}
            secureTextEntry={!showCurPwd}
            autoFocus
          />
          <Pressable
            onPress={() => setShowCurPwd((v) => !v)}
            hitSlop={8}
            accessibilityLabel={
              showCurPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"
            }
          >
            <Ionicons
              name={showCurPwd ? "eye-off-outline" : "eye-outline"}
              size={22}
              color={Color.colorGray500}
            />
          </Pressable>
        </View>
        <View style={s.modalPasswordRow}>
          <TextInput
            value={newPwd}
            onChangeText={setNewPwd}
            placeholder="Nouveau mot de passe (min. 6 car.)"
            placeholderTextColor="rgba(255,255,255,0.3)"
            style={s.modalPasswordInput}
            secureTextEntry={!showNewPwd}
          />
          <Pressable
            onPress={() => setShowNewPwd((v) => !v)}
            hitSlop={8}
            accessibilityLabel={
              showNewPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"
            }
          >
            <Ionicons
              name={showNewPwd ? "eye-off-outline" : "eye-outline"}
              size={22}
              color={Color.colorGray500}
            />
          </Pressable>
        </View>
        <View style={s.modalPasswordRow}>
          <TextInput
            value={confirmPwd}
            onChangeText={setConfirmPwd}
            placeholder="Confirmer le nouveau mot de passe"
            placeholderTextColor="rgba(255,255,255,0.3)"
            style={s.modalPasswordInput}
            secureTextEntry={!showConfirmPwd}
          />
          <Pressable
            onPress={() => setShowConfirmPwd((v) => !v)}
            hitSlop={8}
            accessibilityLabel={
              showConfirmPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"
            }
          >
            <Ionicons
              name={showConfirmPwd ? "eye-off-outline" : "eye-outline"}
              size={22}
              color={Color.colorGray500}
            />
          </Pressable>
        </View>
        {newPwd.length > 0 && newPwd.length < 6 && (
          <Text style={s.modalError}>Minimum 6 caractères</Text>
        )}
        {confirmPwd.length > 0 && newPwd !== confirmPwd && (
          <Text style={s.modalError}>
            Les mots de passe ne correspondent pas
          </Text>
        )}
        <Pressable
          style={[s.modalBtn, saving && { opacity: 0.5 }]}
          onPress={handleChangePassword}
          disabled={saving}
        >
          {saving ? (
            <Spinner size={22} color="#121214" />
          ) : (
            <Text style={s.modalBtnText}>Changer le mot de passe</Text>
          )}
        </Pressable>
      </EditModal>

      {/* ── Avatar picker ── */}
      <EditModal
        visible={modal === "avatar"}
        title="Photo de profil"
        onClose={() => setModal(null)}
      >
        <View style={s.avatarPreviewRow}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={s.avatarPreview} />
          ) : (
            <View style={[s.avatarPreview, s.avatarPlaceholder]}>
              <Text style={[s.avatarInitial, { fontSize: 36 }]}>{initial}</Text>
            </View>
          )}
        </View>
        <Pressable
          style={s.avatarOptionBtn}
          onPress={() => pickImage("library")}
        >
          <Ionicons name="images-outline" size={22} color={Color.colorGold} />
          <Text style={s.avatarOptionText}>Choisir depuis la galerie</Text>
        </Pressable>
        <Pressable
          style={s.avatarOptionBtn}
          onPress={() => pickImage("camera")}
        >
          <Ionicons name="camera-outline" size={22} color={Color.colorGold} />
          <Text style={s.avatarOptionText}>Prendre une photo</Text>
        </Pressable>
        {avatarUrl ? (
          <Pressable
            style={[s.avatarOptionBtn, { borderColor: "#E53E3E" }]}
            onPress={async () => {
              await saveProfile({ avatar_url: "" });
              setModal(null);
            }}
          >
            <Ionicons name="trash-outline" size={22} color="#E53E3E" />
            <Text style={[s.avatarOptionText, { color: "#E53E3E" }]}>
              Supprimer la photo
            </Text>
          </Pressable>
        ) : null}
      </EditModal>

      {/* ── Team picker ── */}
      <EditModal
        visible={modal === "team"}
        title="Écurie favorite"
        onClose={() => setModal(null)}
      >
        <ScrollView
          style={{ maxHeight: 400 }}
          showsVerticalScrollIndicator={false}
        >
          {F1_TEAMS.map((team) => {
            const isSelected = favoriteTeam === team.name;
            return (
              <Pressable
                key={team.id}
                style={[
                  s.teamRow,
                  isSelected && {
                    borderColor: team.color,
                    backgroundColor: `${team.color}15`,
                  },
                ]}
                onPress={() => handleSelectTeam(team.name)}
              >
                <View style={[s.teamColor, { backgroundColor: team.color }]} />
                <Text style={s.teamName}>{team.name}</Text>
                {isSelected && (
                  <Ionicons
                    name="checkmark-circle"
                    size={22}
                    color={team.color}
                  />
                )}
              </Pressable>
            );
          })}
          {/* Option to clear */}
          <Pressable
            style={[
              s.teamRow,
              !favoriteTeam && {
                borderColor: Color.colorGold,
                backgroundColor: `${Color.colorGold}15`,
              },
            ]}
            onPress={() => handleSelectTeam("")}
          >
            <Ionicons
              name="close-circle-outline"
              size={20}
              color={Color.colorWhitesmoke}
            />
            <Text style={s.teamName}>Aucune écurie</Text>
          </Pressable>
        </ScrollView>
      </EditModal>

      <TermsModal visible={showTerms} onClose={() => setShowTerms(false)} />

      {/* ── Saving overlay ── */}
      {saving && (
        <View style={s.savingOverlay}>
          <Spinner size={40} />
        </View>
      )}
    </View>
  );
};

// ═══════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Color.colorGray100 },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 120, paddingHorizontal: 16 },
  headerTitle: {
    fontSize: FontSize.fs_26,
    fontFamily: FontFamily.ntfGrantBold,
    color: Color.colorWhite,
  },

  // ── Profile card ──
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Color.colorGray200,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: Color.colorGray300,
    marginBottom: 20,
  },
  avatarWrapper: { position: "relative" },
  avatar: { width: 80, height: 80, borderRadius: 40 },
  avatarPlaceholder: {
    backgroundColor: Color.colorGray300,
    borderWidth: 2,
    borderColor: Color.colorGold,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    fontSize: 28,
    fontFamily: FontFamily.interBold,
    color: Color.colorWhite,
  },
  cameraBadge: {
    position: "absolute",
    bottom: 0,
    right: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Color.colorGold,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: Color.colorGray200,
  },
  profileInfo: { flex: 1, marginLeft: 16 },
  profileName: {
    fontSize: FontSize.fs_20,
    fontFamily: FontFamily.interBold,
    color: Color.colorWhite,
  },
  profileEmail: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhitesmoke,
    marginTop: 2,
  },
  teamBadge: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: "flex-start",
  },
  teamDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  teamBadgeText: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorWhite,
  },

  // ── Sections ──
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interBold,
    color: Color.colorWhite,
  },
  sectionBody: {
    backgroundColor: Color.colorGray200,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Color.colorGray300,
    overflow: "hidden",
  },

  // ── Field rows ──
  fieldRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
  },
  fieldInfo: { flex: 1 },
  fieldLabel: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhitesmoke,
    marginBottom: 2,
  },
  fieldValue: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorWhite,
  },

  // ── Version ──
  versionText: {
    textAlign: "center",
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interRegular,
    color: "rgba(255,255,255,0.25)",
    marginBottom: 12,
  },

  // ── Logout ──
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Color.colorGray200,
    borderRadius: 12,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: "rgba(229,62,62,0.3)",
  },
  logoutText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interBold,
    color: "#E53E3E",
  },

  // ── Navbar ──
  navbarContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },

  // ── Modal ──
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  modalContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  modalContent: {
    backgroundColor: Color.colorGray200,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignSelf: "center",
    marginTop: 10,
    marginBottom: 16,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: FontSize.fs_20,
    fontFamily: FontFamily.interBold,
    color: Color.colorWhite,
  },
  modalInput: {
    backgroundColor: Color.colorGray300,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: Color.colorWhite,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    marginBottom: 12,
  },
  modalPasswordRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Color.colorGray300,
    borderRadius: 10,
    paddingLeft: 16,
    paddingRight: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    marginBottom: 12,
  },
  modalPasswordInput: {
    flex: 1,
    paddingVertical: 12,
    paddingRight: 8,
    color: Color.colorWhite,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_14,
  },
  modalHint: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhitesmoke,
    marginBottom: 16,
    textAlign: "right",
  },
  modalError: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interRegular,
    color: "#E53E3E",
    marginBottom: 8,
  },
  modalBtn: {
    backgroundColor: Color.colorGold,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  modalBtnText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interBold,
    color: Color.colorGray100,
  },

  // ── Avatar modal ──
  avatarPreviewRow: {
    alignItems: "center",
    marginBottom: 20,
  },
  avatarPreview: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  avatarOptionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Color.colorGray300,
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  avatarOptionText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorWhite,
  },

  // ── Team picker ──
  teamRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    backgroundColor: Color.colorGray300,
  },
  teamColor: {
    width: 24,
    height: 24,
    borderRadius: 6,
  },
  teamName: {
    flex: 1,
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorWhite,
  },

  // ── Saving overlay ──
  savingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
  },
});

export default ProfileScreen;
