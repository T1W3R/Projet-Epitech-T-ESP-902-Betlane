import * as React from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Switch,
  FlatList,
  TouchableOpacity,
  Image as RNImage,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { Color, FontFamily, FontSize, Padding } from "../../GlobalStyles";
import Header from "../components/Header";
import { ChevronLeft } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import { useAuth } from "../store/auth/AuthContext";
import { createTeam } from "../services/teamService";
import { useF1SeasonData } from "../hooks/useF1SeasonData";
import { getTeamLogoSource } from "../utils/teamLogos";
import type { Team } from "../../src/data/mockData";

type LogoOption = {
  id: string;
  label: string;
  source: any;
};

const FALLBACK_LOGOS: LogoOption[] = [
  { id: "alpine", label: "Alpine", source: require("../../assets/logo/alpine.png") },
  { id: "aston_martin", label: "Aston Martin", source: require("../../assets/logo/aston_martin.png") },
  { id: "ferrari", label: "Ferrari", source: require("../../assets/logo/ferrari.png") },
  { id: "haas", label: "Haas", source: require("../../assets/logo/haas.png") },
  { id: "mclaren", label: "McLaren", source: require("../../assets/logo/mclaren.png") },
  { id: "mercedes", label: "Mercedes", source: require("../../assets/logo/mercedes.png") },
  { id: "rb", label: "Racing Bulls", source: require("../../assets/logo/racing_bulls.png") },
  { id: "red_bull", label: "Red Bull", source: require("../../assets/logo/redbull.png") },
  { id: "sauber", label: "Sauber", source: require("../../assets/logo/cadillac.png") },
  { id: "williams", label: "Williams", source: require("../../assets/logo/williams.png") },
];

const CreateTeamScreen = () => {
  const { teams } = useF1SeasonData();
  const logos: LogoOption[] = React.useMemo(() => {
    if (teams && teams.length > 0) {
      return teams
        .map((t: Team) => ({
          id: t.id,
          label: t.name,
          source: getTeamLogoSource(t.id),
        }))
        .filter((l: LogoOption) => l.source != null) as LogoOption[];
    }
    return FALLBACK_LOGOS;
  }, [teams]);

  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isOpenGroup, setIsOpenGroup] = React.useState(true);
  const [selectedLogo, setSelectedLogo] = React.useState<string | null>(null);
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user } = useAuth();
  const ownerId = user?.id || "";

  const [submitting, setSubmitting] = React.useState(false);
  const canSubmit =
    name.trim().length > 0 && selectedLogo !== null && !!ownerId && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const team = await createTeam({
        name,
        description,
        logoId: selectedLogo,
        isOpen: isOpenGroup,
        ownerId,
      });
      navigation.replace("TeamDetail", { teamId: team.id });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <Header
        leftButton={
          <Pressable onPress={() => navigation.goBack()}>
            <ChevronLeft size={24} color={Color.colorWhite} />
          </Pressable>
        }
        centerContent={<Text style={styles.title}>Créer une écurie</Text>}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardAvoid}
        keyboardVerticalOffset={100}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.label}>Nom</Text>
          <TextInput
            placeholder="Nom de l’écurie"
            value={name}
            onChangeText={setName}
            style={styles.input}
            placeholderTextColor={Color.colorGray500}
          />

          <Text style={styles.label}>Description</Text>
          <TextInput
            placeholder="Décrivez votre écurie"
            value={description}
            onChangeText={setDescription}
            style={[styles.input, styles.multiline]}
            placeholderTextColor={Color.colorGray500}
            multiline
            numberOfLines={4}
          />

          <View style={styles.switchRow}>
            <Text style={styles.label}>Groupe ouvert</Text>
            <Switch value={isOpenGroup} onValueChange={setIsOpenGroup} />
          </View>

          <Text style={styles.label}>Logo</Text>
          <FlatList
            data={logos}
            keyExtractor={(item) => item.id}
            numColumns={3}
            columnWrapperStyle={styles.logoRow}
            scrollEnabled={false}
            renderItem={({ item }) => {
              const isSelected = selectedLogo === item.id;
              return (
                <TouchableOpacity
                  onPress={() => setSelectedLogo(item.id)}
                  style={[
                    styles.logoItem,
                    isSelected && styles.logoItemSelected,
                  ]}
                  activeOpacity={0.8}
                >
                  <Image
                    source={item.source}
                    style={styles.logoImage}
                    contentFit="contain"
                  />
                  <Text style={styles.logoText}>{item.label}</Text>
                </TouchableOpacity>
              );
            }}
          />

          <TouchableOpacity
            onPress={handleSubmit}
            style={[
              styles.submitButton,
              !canSubmit && styles.submitButtonDisabled,
            ]}
            disabled={!canSubmit}
            activeOpacity={0.8}
          >
            <Text style={styles.submitText}>
              {submitting ? "Création..." : "Créer"}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Color.colorGray100,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  container: {
    paddingHorizontal: 16,
    paddingTop: 0,
    paddingBottom: 40,
  },
  title: {
    fontSize: FontSize.fs_26,
    fontFamily: FontFamily.ntfGrantBold,
    fontWeight: "700",
    textAlign: "center",
    color: Color.colorWhite,
    letterSpacing: 1.2,
  },
  label: {
    color: Color.colorWhite,
    fontSize: FontSize.fs_14,
    marginBottom: Padding.padding_8,
    fontFamily: FontFamily.interRegular,
    letterSpacing: 1.2,
  },
  input: {
    backgroundColor: Color.colorGray200,
    borderWidth: 1,
    borderColor: Color.colorGray400,
    borderRadius: 8,
    color: Color.colorWhite,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
    fontFamily: FontFamily.interRegular,
  },
  multiline: {
    minHeight: 100,
    textAlignVertical: "top",
  },
  logoRow: {
    justifyContent: "space-between",
    marginBottom: 12,
  },
  logoItem: {
    width: "31%",
    backgroundColor: Color.colorGray200,
    borderWidth: 1,
    borderColor: Color.colorGray400,
    borderRadius: 8,
    padding: 8,
    marginHorizontal: 2,
    marginVertical: 4,
    alignItems: "center",
  },
  logoItemSelected: {
    borderColor: Color.colorGold,
  },
  logoImage: {
    width: 64,
    height: 48,
    marginBottom: 6,
  },
  logoText: {
    color: Color.colorGray500,
    fontSize: 12,
    fontFamily: FontFamily.interRegular,
    textAlign: "center",
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  submitButton: {
    backgroundColor: Color.colorGold,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitText: {
    color: Color.colorGray100,
    fontSize: 16,
    fontFamily: FontFamily.interBold,
  },
});

export default CreateTeamScreen;
