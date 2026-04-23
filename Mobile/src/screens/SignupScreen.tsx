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
import { Ionicons } from "@expo/vector-icons";
import TermsModal from "../components/TermsModal";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { SignupFormValues, signupSchema } from "../validation/authSchemas";

export default function SignupScreen() {
  const { signUpWithEmail } = useAuth();
  const [showTerms, setShowTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitted },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    mode: "onChange",
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
      acceptedTerms: false,
    },
  });
  const acceptedTerms = watch("acceptedTerms");

  const handleSignUp = async ({ email, password }: SignupFormValues) => {
    setLoading(true);
    try {
      await signUpWithEmail(email.trim(), password);
      // Si on arrive ici, l'inscription a réussi
      // L'AuthContext met à jour le user, ce qui devrait déclencher la navigation
      Alert.alert("Succès", "Compte créé avec succès !");
    } catch (error: any) {
      console.error("Signup error:", error);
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
              }}
            >
              Inscription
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
                    borderColor:
                      isSubmitted && errors.email ? "#ef4444" : "#e5e7eb",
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
                    onChangeText={onChange}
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
            {isSubmitted && errors.email ? (
              <Text
                style={{
                  color: "#ef4444",
                  fontFamily: FontFamily.interRegular,
                  fontSize: FontSize.fs_12,
                }}
              >
                {errors.email.message}
              </Text>
            ) : null}
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <View
                  style={{
                    backgroundColor: Color.colorWhite,
                    borderWidth: 1,
                    borderColor:
                      isSubmitted && errors.password ? "#ef4444" : "#e5e7eb",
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
                    onChangeText={onChange}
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
            {isSubmitted && errors.password ? (
              <Text
                style={{
                  color: "#ef4444",
                  fontFamily: FontFamily.interRegular,
                  fontSize: FontSize.fs_12,
                }}
              >
                {errors.password.message}
              </Text>
            ) : null}
            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { onChange, onBlur, value } }) => (
                <View
                  style={{
                    backgroundColor: Color.colorWhite,
                    borderWidth: 1,
                    borderColor:
                      isSubmitted && errors.confirmPassword
                        ? "#ef4444"
                        : "#e5e7eb",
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
                    onChangeText={onChange}
                    placeholder="Confirmer le mot de passe"
                    placeholderTextColor="#6b7280"
                    secureTextEntry={!showConfirmPassword}
                    editable={!loading}
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      color: "#1f2937",
                      fontFamily: FontFamily.interRegular,
                    }}
                  />
                  <Pressable
                    onPress={() => setShowConfirmPassword((prev) => !prev)}
                    disabled={loading}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={
                        showConfirmPassword ? "eye-off-outline" : "eye-outline"
                      }
                      size={20}
                      color="#6b7280"
                    />
                  </Pressable>
                </View>
              )}
            />
            {isSubmitted && errors.confirmPassword ? (
              <Text
                style={{
                  color: "#ef4444",
                  fontFamily: FontFamily.interRegular,
                  fontSize: FontSize.fs_12,
                }}
              >
                {errors.confirmPassword.message}
              </Text>
            ) : null}
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginTop: 18,
            }}
          >
            <Pressable
              onPress={() =>
                setValue("acceptedTerms", !acceptedTerms, {
                  shouldValidate: true,
                })
              }
              disabled={loading}
              style={{
                width: 22,
                height: 22,
                borderRadius: 5,
                borderWidth: 1.5,
                borderColor: acceptedTerms ? Color.colorGold : "#d1d5db",
                backgroundColor: acceptedTerms
                  ? Color.colorGold
                  : "transparent",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 10,
              }}
            >
              {acceptedTerms ? (
                <Ionicons
                  name="checkmark"
                  size={16}
                  color={Color.colorGray100}
                />
              ) : null}
            </Pressable>
            <Text
              style={{
                color: Color.colorGray500,
                fontFamily: FontFamily.interRegular,
                fontSize: FontSize.fs_14,
              }}
            >
              J'accepte les{" "}
            </Text>
            <Pressable onPress={() => setShowTerms(true)} disabled={loading}>
              <Text
                style={{
                  color: Color.colorWhite,
                  fontFamily: FontFamily.interBold,
                  fontSize: FontSize.fs_14,
                  textDecorationLine: "underline",
                }}
              >
                Conditions d'utilisation
              </Text>
            </Pressable>
          </View>
          {isSubmitted && errors.acceptedTerms ? (
            <Text
              style={{
                color: "#ef4444",
                fontFamily: FontFamily.interRegular,
                fontSize: FontSize.fs_12,
                marginTop: 6,
              }}
            >
              {errors.acceptedTerms.message}
            </Text>
          ) : null}

          <Pressable
            onPress={handleSubmit(handleSignUp)}
            disabled={loading}
            style={{
              backgroundColor: loading ? Color.colorGray400 : Color.colorGold,
              paddingVertical: 14,
              borderRadius: 12,
              alignItems: "center",
              marginTop: 60,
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
                Créer mon compte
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
              Déjà un compte ?{" "}
            </Text>
            <Pressable onPress={() => navigation.navigate("Login")}>
              <Text
                style={{
                  color: Color.colorWhite,
                  fontFamily: FontFamily.interBold,
                }}
              >
                Connexion
              </Text>
            </Pressable>
          </View>
        </View>
      </TouchableWithoutFeedback>
      <TermsModal visible={showTerms} onClose={() => setShowTerms(false)} />
    </SafeAreaView>
  );
}
