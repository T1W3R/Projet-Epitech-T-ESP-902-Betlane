import React, { useState } from "react";
import { View, Text, TextInput, Pressable, SafeAreaView, ImageBackground, Alert } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import { useAuth } from "../store/auth/AuthContext";
import { FontFamily, FontSize } from "../../GlobalStyles";
import Spinner from "../components/Spinner";
import { useTheme } from "../store/theme/ThemeContext";

export default function LoginScreen() {
  const { signInWithEmail } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();

  const handleSignIn = async () => {
    if (!email?.trim() || !password) {
      Alert.alert("Erreur", "Veuillez remplir l'email et le mot de passe");
      return;
    }
    setLoading(true);
    try {
      await signInWithEmail(email.trim(), password);
    } catch (error: any) {
      Alert.alert("Erreur de connexion", error?.message || "Identifiants incorrects ou serveur inaccessible");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.colorGray100 }}>
      <ImageBackground
        source={require("../../assets/finished.png")}
        resizeMode="cover"
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.06 }}
      />
      <View style={{ flex: 1, paddingHorizontal: 24, justifyContent: "center" }}>
        <View style={{ alignItems: "center", marginBottom: 32 }}>
          <Text style={{ color: colors.colorWhite, fontFamily: FontFamily.interBold, fontSize: FontSize.fs_30, letterSpacing: 1.2 }}>Connexion</Text>
          <Text style={{ color: colors.colorGray500, fontFamily: FontFamily.interRegular, fontSize: FontSize.fs_14, marginTop: 8 }}>Reviens en piste</Text>
        </View>

        <View style={{ gap: 12 }}>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor={colors.colorGray500}
            autoCapitalize="none"
            keyboardType="email-address"
            style={{ backgroundColor: colors.colorGray200, borderWidth: 1, borderColor: colors.colorGray400, paddingVertical: 14, paddingHorizontal: 14, borderRadius: 10, color: colors.colorWhite, fontFamily: FontFamily.interRegular }}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Mot de passe"
            placeholderTextColor={colors.colorGray500}
            secureTextEntry
            style={{ backgroundColor: colors.colorGray200, borderWidth: 1, borderColor: colors.colorGray400, paddingVertical: 14, paddingHorizontal: 14, borderRadius: 10, color: colors.colorWhite, fontFamily: FontFamily.interRegular }}
          />
        </View>

        <Pressable
          onPress={handleSignIn}
          disabled={loading}
          style={{ backgroundColor: colors.colorGold, paddingVertical: 14, borderRadius: 10, alignItems: "center", marginTop: 16 }}
        >
          {loading ? (
            <Spinner size={28} />
          ) : (
            <Text style={{ color: colors.colorGray100, fontFamily: FontFamily.interBold, fontSize: FontSize.fs_16 }}>Se connecter</Text>
          )}
        </Pressable>

        <Pressable
          onPress={() => Alert.alert("Info", "Connexion Google coming soon")}
          style={{ backgroundColor: colors.colorGray200, borderWidth: 1, borderColor: colors.colorGray400, paddingVertical: 14, borderRadius: 10, alignItems: "center", marginTop: 12 }}
        >
          <Text style={{ color: colors.colorWhite, fontFamily: FontFamily.interBold, fontSize: FontSize.fs_16 }}>Continuer avec Google</Text>
        </Pressable>

        <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 16 }}>
          <Text style={{ color: colors.colorGray500, fontFamily: FontFamily.interRegular }}>Pas de compte ? </Text>
          <Pressable onPress={() => navigation.navigate("Signup")}>
            <Text style={{ color: colors.colorWhite, fontFamily: FontFamily.interBold }}>Inscription</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}


