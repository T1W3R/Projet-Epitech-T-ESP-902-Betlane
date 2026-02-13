import React, { useState } from "react";
import { View, Text, TextInput, Pressable, SafeAreaView, ImageBackground, Alert } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import { useAuth } from "../store/auth/AuthContext";
import { Color, FontFamily, FontSize, Padding, Border } from "../../GlobalStyles";
import Spinner from "../components/Spinner";

export default function LoginScreen() {
  const { signInWithEmail } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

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
    <SafeAreaView style={{ flex: 1, backgroundColor: Color.colorGray100 }}>
      <ImageBackground
        source={require("../../assets/finished.png")}
        resizeMode="cover"
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.06 }}
      />
      <View style={{ flex: 1, paddingHorizontal: 24, justifyContent: "center" }}>
        <View style={{ alignItems: "center", marginBottom: 32 }}>
          <Text style={{ color: Color.colorWhite, fontFamily: FontFamily.interBold, fontSize: FontSize.fs_30, letterSpacing: 1.2 }}>Connexion</Text>
          <Text style={{ color: Color.colorGray500, fontFamily: FontFamily.interRegular, fontSize: FontSize.fs_14, marginTop: 8 }}>Reviens en piste</Text>
        </View>

        <View style={{ gap: 12 }}>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor={Color.colorGray500}
            autoCapitalize="none"
            keyboardType="email-address"
            style={{ backgroundColor: Color.colorGray200, borderWidth: 1, borderColor: Color.colorGray400, paddingVertical: 14, paddingHorizontal: 14, borderRadius: 10, color: Color.colorWhite, fontFamily: FontFamily.interRegular }}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Mot de passe"
            placeholderTextColor={Color.colorGray500}
            secureTextEntry
            style={{ backgroundColor: Color.colorGray200, borderWidth: 1, borderColor: Color.colorGray400, paddingVertical: 14, paddingHorizontal: 14, borderRadius: 10, color: Color.colorWhite, fontFamily: FontFamily.interRegular }}
          />
        </View>

        <Pressable
          onPress={handleSignIn}
          disabled={loading}
          style={{ backgroundColor: Color.colorGold, paddingVertical: 14, borderRadius: 10, alignItems: "center", marginTop: 16 }}
        >
          {loading ? (
            <Spinner size={28} />
          ) : (
            <Text style={{ color: Color.colorGray100, fontFamily: FontFamily.interBold, fontSize: FontSize.fs_16 }}>Se connecter</Text>
          )}
        </Pressable>

        <Pressable
          onPress={() => Alert.alert("Info", "Connexion Google coming soon")}
          style={{ backgroundColor: Color.colorGray200, borderWidth: 1, borderColor: Color.colorGray400, paddingVertical: 14, borderRadius: 10, alignItems: "center", marginTop: 12 }}
        >
          <Text style={{ color: Color.colorWhite, fontFamily: FontFamily.interBold, fontSize: FontSize.fs_16 }}>Continuer avec Google</Text>
        </Pressable>

        <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 16 }}>
          <Text style={{ color: Color.colorGray500, fontFamily: FontFamily.interRegular }}>Pas de compte ? </Text>
          <Pressable onPress={() => navigation.navigate("Signup")}> 
            <Text style={{ color: Color.colorWhite, fontFamily: FontFamily.interBold }}>Inscription</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}


