import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  SafeAreaView,
  ImageBackground,
  Alert,
  Image,
  Keyboard,
  TouchableWithoutFeedback,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import { useAuth } from "../store/auth/AuthContext";
import { Color, FontFamily, FontSize } from "../../GlobalStyles";
import Spinner from "../components/Spinner";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoginFormValues, loginSchema } from "../validation/authSchemas";
import { Ionicons } from "@expo/vector-icons";

export default function LoginScreen() {
  const LOGIN_ERROR_MESSAGE = "Les informations de connexion sont incorrectes.";
  const { signInWithEmail } = useAuth();
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { control, handleSubmit } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: "onChange",
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const handleSignIn = async ({ email, password }: LoginFormValues) => {
    setAuthError(null);
    setLoading(true);
    try {
      await signInWithEmail(email.trim(), password);
    } catch {
      setAuthError(LOGIN_ERROR_MESSAGE);
    } finally {
      setLoading(false);
    }
  };

  const handleInvalidSignIn = () => {
    setAuthError(LOGIN_ERROR_MESSAGE);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Color.colorGray100 }}>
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
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <View
          style={{ flex: 1, paddingHorizontal: 24, justifyContent: "center" }}
        >
          <View style={{ alignItems: "center", marginBottom: 26 }}>
            <Image
              source={require("../../assets/betlane.png")}
              resizeMode="contain"
              style={{ width: 100, height: 50, marginBottom: 30 }}
            />
            <Text
              style={{
                color: Color.colorWhite,
                fontFamily: FontFamily.driverBold,
                fontSize: FontSize.fs_30,
                letterSpacing: 1.2,
                marginBottom: 60,
                marginTop: 10,
              }}
            >
              Connexion
            </Text>
          </View>

          <View style={{ gap: 18 }}>
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <View
                  style={{
                    backgroundColor: Color.colorWhite,
                    borderWidth: 1,
                    borderColor: "#e5e7eb",
                    paddingVertical: 2,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    flexDirection: "row",
                    alignItems: "center",
                  }}
                >
                  <TextInput
                    value={value}
                    onBlur={onBlur}
                    onChangeText={(text) => {
                      setAuthError(null);
                      onChange(text);
                    }}
                    placeholder="Email"
                    placeholderTextColor="#6b7280"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    editable={!loading}
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      color: "#1f2937",
                      fontFamily: FontFamily.interRegular,
                    }}
                  />
                </View>
              )}
            />
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <View
                  style={{
                    backgroundColor: Color.colorWhite,
                    borderWidth: 1,
                    borderColor: "#e5e7eb",
                    paddingVertical: 2,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    flexDirection: "row",
                    alignItems: "center",
                  }}
                >
                  <TextInput
                    value={value}
                    onBlur={onBlur}
                    onChangeText={(text) => {
                      setAuthError(null);
                      onChange(text);
                    }}
                    placeholder="Mot de passe"
                    placeholderTextColor="#6b7280"
                    secureTextEntry={!showPassword}
                    editable={!loading}
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      color: "#1f2937",
                      fontFamily: FontFamily.interRegular,
                    }}
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    disabled={loading}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={20}
                      color="#6b7280"
                    />
                  </Pressable>
                </View>
              )}
            />
          </View>

          {authError ? (
            <Text
              style={{
                color: "#ef4444",
                fontFamily: FontFamily.interRegular,
                fontSize: FontSize.fs_12,
                marginTop: 10,
              }}
            >
              {authError}
            </Text>
          ) : null}

          <Pressable
            onPress={handleSubmit(handleSignIn, handleInvalidSignIn)}
            disabled={loading}
            style={{
              backgroundColor: loading ? Color.colorGray400 : Color.colorGold,
              paddingVertical: 14,
              borderRadius: 12,
              alignItems: "center",
              marginTop: 40,
            }}
          >
            {loading ? (
              <Spinner size={28} />
            ) : (
              <Text
                style={{
                  color: Color.colorGray100,
                  fontFamily: FontFamily.interBold,
                  fontSize: FontSize.fs_16,
                }}
              >
                Se connecter
              </Text>
            )}
          </Pressable>

          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              marginTop: 18,
            }}
          >
            <Text
              style={{
                color: Color.colorGray500,
                fontFamily: FontFamily.interRegular,
              }}
            >
              Pas de compte ?{" "}
            </Text>
            <Pressable onPress={() => navigation.navigate("Signup")}>
              <Text
                style={{
                  color: Color.colorWhite,
                  fontFamily: FontFamily.interBold,
                }}
              >
                Inscription
              </Text>
            </Pressable>
          </View>
        </View>
      </TouchableWithoutFeedback>
    </SafeAreaView>
  );
}
