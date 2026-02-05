import React, { useState } from "react";
import { View, Text, TextInput, Pressable, SafeAreaView, ImageBackground, Alert, ActivityIndicator } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import { useAuth } from "../store/auth/AuthContext";
import { Color, FontFamily, FontSize } from "../../GlobalStyles";

export default function SignupScreen() {
  const { signUpWithEmail } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const handleSignUp = async () => {
    if (!email || !password) {
      Alert.alert("Erreur", "Veuillez remplir tous les champs");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Erreur", "Le mot de passe doit contenir au moins 6 caractères");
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
      Alert.alert("Erreur d'inscription", error.message || "Une erreur est survenue");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Color.colorGray100 }}>
      <ImageBackground
        source={require("../../assets/finished.png")}
        resizeMode="cover"
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.06 }}
      />
      <View style={{ flex: 1, paddingHorizontal: 24, justifyContent: "center" }}>
        <View style={{ alignItems: "center", marginBottom: 32 }}>
          <Text style={{ color: Color.colorWhite, fontFamily: FontFamily.interBold, fontSize: FontSize.fs_30, letterSpacing: 1.2 }}>Inscription</Text>
          <Text style={{ color: Color.colorGray500, fontFamily: FontFamily.interRegular, fontSize: FontSize.fs_14, marginTop: 8 }}>Rejoins la grille</Text>
        </View>

        <View style={{ gap: 12 }}>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor={Color.colorGray500}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!loading}
            style={{ backgroundColor: Color.colorGray200, borderWidth: 1, borderColor: Color.colorGray400, paddingVertical: 14, paddingHorizontal: 14, borderRadius: 10, color: Color.colorWhite, fontFamily: FontFamily.interRegular }}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Mot de passe"
            placeholderTextColor={Color.colorGray500}
            secureTextEntry
            editable={!loading}
            style={{ backgroundColor: Color.colorGray200, borderWidth: 1, borderColor: Color.colorGray400, paddingVertical: 14, paddingHorizontal: 14, borderRadius: 10, color: Color.colorWhite, fontFamily: FontFamily.interRegular }}
          />
        </View>

        <Pressable
          onPress={handleSignUp}
          disabled={loading}
          style={{ backgroundColor: loading ? Color.colorGray400 : Color.colorGold, paddingVertical: 14, borderRadius: 10, alignItems: "center", marginTop: 16 }}
        >
          {loading ? (
            <ActivityIndicator color={Color.colorGray100} />
          ) : (
            <Text style={{ color: Color.colorGray100, fontFamily: FontFamily.interBold, fontSize: FontSize.fs_16 }}>Créer mon compte</Text>
          )}
        </Pressable>

        <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 16 }}>
          <Text style={{ color: Color.colorGray500, fontFamily: FontFamily.interRegular }}>Déjà un compte ? </Text>
          <Pressable onPress={() => navigation.navigate("Login")}>
            <Text style={{ color: Color.colorWhite, fontFamily: FontFamily.interBold }}>Connexion</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
