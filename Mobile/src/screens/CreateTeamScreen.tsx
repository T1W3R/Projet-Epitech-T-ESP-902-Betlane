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
import { FontFamily, FontSize, Padding } from "../../GlobalStyles";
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
import { useTheme } from "../store/theme/ThemeContext";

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
  const { colors } = useTheme();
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

  const dynamicStyles = React.useMemo(() => StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.colorGray100,
    },
    title: {
      fontSize: FontSize.fs_26,
      fontFamily: FontFamily.ntfGrantBold,
      fontWeight: "700",
      textAlign: "center",
      color: colors.colorWhite,
      letterSpacing: 1.2,
    },
    label: {
      color: colors.colorWhite,
      fontSize: FontSize.fs_14,
      marginBottom: Padding.padding_8,
      fontFamily: FontFamily.interRegular,
      letterSpacing: 1.2,
    },
    input: {
      backgroundColor: colors.colorGray200,
      borderWidth: 1,
      borderColor: colors.colorGray400,
      borderRadius: 8,
      color: colors.colorWhite,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 16,
      fontFamily: FontFamily.interRegular,
    },
    logoItem: {
      width: "31%",
      backgroundColor: colors.colorGray200,
      borderWidth: 1,
      borderColor: colors.colorGray400,
      borderRadius: 8,
      padding: 8,
      marginHorizontal: 2,
      marginVertical: 4,
      alignItems: "center",
    },
    logoItemSelected: {
      borderColor: colors.colorGold,
    },
    logoText: {
      color: colors.colorGray500,
      fontSize: 12,
      fontFamily: FontFamily.interRegular,
      textAlign: "center",
    },
    submitButton: {
      backgroundColor: colors.colorGold,
      paddingVertical: 12,
      borderRadius: 8,
      alignItems: "center",
    },
    submitText: {
      color: colors.colorGray100,
      fontSize: 16,
      fontFamily: FontFamily.interBold,
    },
  }), [colors]);

  return (
    <View style={dynamicStyles.screen}>
      <Header
        leftButton={
          <Pressable onPress={() => navigation.goBack()}>
            <ChevronLeft size={24} color={colors.colorWhite} />
          </Pressable>
        }
        centerContent={<Text style={dynamicStyles.title}>Créer une écurie</Text>}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={staticStyles.keyboardAvoid}
        keyboardVerticalOffset={100}
      >
        <ScrollView
          style={staticStyles.scroll}
          contentContainerStyle={staticStyles.container}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={dynamicStyles.label}>Nom</Text>
          <TextInput
            placeholder="Nom de l'écurie"
            value={name}
            onChangeText={setName}
            style={dynamicStyles.input}
            placeholderTextColor={colors.colorGray500}
          />

          <Text style={dynamicStyles.label}>Description</Text>
          <TextInput
            placeholder="Décrivez votre écurie"
            value={description}
            onChangeText={setDescription}
            style={[dynamicStyles.input, staticStyles.multiline]}
            placeholderTextColor={colors.colorGray500}
            multiline
            numberOfLines={4}
          />

          <View style={staticStyles.switchRow}>
            <Text style={dynamicStyles.label}>Groupe ouvert</Text>
            <Switch value={isOpenGroup} onValueChange={setIsOpenGroup} />
          </View>

          <Text style={dynamicStyles.label}>Logo</Text>
          <FlatList
            data={logos}
            keyExtractor={(item) => item.id}
            numColumns={3}
            columnWrapperStyle={staticStyles.logoRow}
            scrollEnabled={false}
            renderItem={({ item }) => {
              const isSelected = selectedLogo === item.id;
              return (
                <TouchableOpacity
                  onPress={() => setSelectedLogo(item.id)}
                  style={[
                    dynamicStyles.logoItem,
                    isSelected && dynamicStyles.logoItemSelected,
                  ]}
                  activeOpacity={0.8}
                >
                  <Image
                    source={item.source}
                    style={staticStyles.logoImage}
                    contentFit="contain"
                  />
                  <Text style={dynamicStyles.logoText}>{item.label}</Text>
                </TouchableOpacity>
              );
            }}
          />

          <TouchableOpacity
            onPress={handleSubmit}
            style={[
              dynamicStyles.submitButton,
              !canSubmit && staticStyles.submitButtonDisabled,
            ]}
            disabled={!canSubmit}
            activeOpacity={0.8}
          >
            <Text style={dynamicStyles.submitText}>
              {submitting ? "Création..." : "Créer"}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const staticStyles = StyleSheet.create({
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
  multiline: {
    minHeight: 100,
    textAlignVertical: "top",
  },
  logoRow: {
    justifyContent: "space-between",
    marginBottom: 12,
  },
  logoImage: {
    width: 64,
    height: 48,
    marginBottom: 6,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
});

export default CreateTeamScreen;
