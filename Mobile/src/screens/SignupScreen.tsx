import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  SafeAreaView,
  ImageBackground,
  Alert,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import { useAuth } from "../store/auth/AuthContext";
import { FontFamily, FontSize } from "../../GlobalStyles";
import Spinner from "../components/Spinner";
import { Ionicons } from "@expo/vector-icons";
import TermsModal from "../components/TermsModal";
import { useTheme } from "../store/theme/ThemeContext";

export default function SignupScreen() {
  const { signUpWithEmail } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();

  const handleSignUp = async () => {
    if (!email || !password) {
      Alert.alert("Erreur", "Veuillez remplir tous les champs");
      return;
    }
    if (password.length < 6) {
      Alert.alert(
        "Erreur",
        "Le mot de passe doit contenir au moins 6 caractères",
      );
      return;
    }
    if (!acceptedTerms) {
      Alert.alert(
        "CGU requises",
        "Veuillez accepter les CGU pour créer un compte.",
      );
      return;
    }

    setLoading(true);
    try {
      await signUpWithEmail(email, password);
      // Si on arrive ici, l'inscription a réussi
      // L'AuthContext met à jour le user, ce qui devrait déclencher la navigation
      Alert.alert("Succès", "Compte créé avec succès !");
    } catch (error: any) {
      console.error("Signup error:", error);
      Alert.alert(
        "Erreur d'inscription",
        error.message || "Une erreur est survenue",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.colorGray100 }}>
      <ImageBackground
        source={require("../../assets/finished.png")}
        resizeMode="cover"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          opacity: 0.06,
        }}
      />
      <View
        style={{ flex: 1, paddingHorizontal: 24, justifyContent: "center" }}
      >
        <View style={{ alignItems: "center", marginBottom: 32 }}>
          <Text
            style={{
              color: colors.colorWhite,
              fontFamily: FontFamily.interBold,
              fontSize: FontSize.fs_30,
              letterSpacing: 1.2,
            }}
          >
            Inscription
          </Text>
          <Text
            style={{
              color: colors.colorGray500,
              fontFamily: FontFamily.interRegular,
              fontSize: FontSize.fs_14,
              marginTop: 8,
            }}
          >
            Rejoins la grille
          </Text>
        </View>

        <View style={{ gap: 12 }}>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor={colors.colorGray500}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!loading}
            style={{
              backgroundColor: colors.colorGray200,
              borderWidth: 1,
              borderColor: colors.colorGray400,
              paddingVertical: 14,
              paddingHorizontal: 14,
              borderRadius: 10,
              color: colors.colorWhite,
              fontFamily: FontFamily.interRegular,
            }}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Mot de passe"
            placeholderTextColor={colors.colorGray500}
            secureTextEntry
            editable={!loading}
            style={{
              backgroundColor: colors.colorGray200,
              borderWidth: 1,
              borderColor: colors.colorGray400,
              paddingVertical: 14,
              paddingHorizontal: 14,
              borderRadius: 10,
              color: colors.colorWhite,
              fontFamily: FontFamily.interRegular,
            }}
          />
        </View>

        <View
          style={{ flexDirection: "row", alignItems: "center", marginTop: 16 }}
        >
          <Pressable
            onPress={() => setAcceptedTerms((prev) => !prev)}
            disabled={loading}
            style={{
              width: 22,
              height: 22,
              borderRadius: 5,
              borderWidth: 1.5,
              borderColor: acceptedTerms ? colors.colorGold : colors.colorGray500,
              backgroundColor: acceptedTerms ? colors.colorGold : "transparent",
              alignItems: "center",
              justifyContent: "center",
              marginRight: 10,
            }}
          >
            {acceptedTerms ? (
              <Ionicons name="checkmark" size={16} color={colors.colorGray100} />
            ) : null}
          </Pressable>
          <Text
            style={{
              color: colors.colorGray500,
              fontFamily: FontFamily.interRegular,
              fontSize: FontSize.fs_14,
            }}
          >
            J'accepte les{" "}
          </Text>
          <Pressable onPress={() => setShowTerms(true)} disabled={loading}>
            <Text
              style={{
                color: colors.colorWhite,
                fontFamily: FontFamily.interBold,
                fontSize: FontSize.fs_14,
                textDecorationLine: "underline",
              }}
            >
              Conditions d'utilisation
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={handleSignUp}
          disabled={loading || !acceptedTerms}
          style={{
            backgroundColor:
              loading || !acceptedTerms ? colors.colorGray400 : colors.colorGold,
            paddingVertical: 14,
            borderRadius: 10,
            alignItems: "center",
            marginTop: 16,
          }}
        >
          {loading ? (
            <Spinner size={28} />
          ) : (
            <Text
              style={{
                color: colors.colorGray100,
                fontFamily: FontFamily.interBold,
                fontSize: FontSize.fs_16,
              }}
            >
              Créer mon compte
            </Text>
          )}
        </Pressable>

        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            marginTop: 16,
          }}
        >
          <Text
            style={{
              color: colors.colorGray500,
              fontFamily: FontFamily.interRegular,
            }}
          >
            Déjà un compte ?{" "}
          </Text>
          <Pressable onPress={() => navigation.navigate("Login")}>
            <Text
              style={{
                color: colors.colorWhite,
                fontFamily: FontFamily.interBold,
              }}
            >
              Connexion
            </Text>
          </Pressable>
        </View>
      </View>
      <TermsModal visible={showTerms} onClose={() => setShowTerms(false)} />
    </SafeAreaView>
  );
}
