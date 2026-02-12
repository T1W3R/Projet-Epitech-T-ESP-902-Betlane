import * as React from "react";
import { StyleSheet, View, Text, ActivityIndicator, Alert } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import { Color, FontFamily, FontSize } from "../../GlobalStyles";
import { joinTeam } from "../services/teamService";
import { useAuth } from "../store/auth/AuthContext";

type JoinTeamScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  "JoinTeam"
>;

const JoinTeamScreen = () => {
  const navigation = useNavigation<JoinTeamScreenNavigationProp>();
  const route = useRoute();
  const { teamId } = route.params as { teamId: string };
  const { user } = useAuth();

  React.useEffect(() => {
    if (!user?.id) {
      Alert.alert("Erreur", "Vous devez être connecté pour rejoindre un groupe.");
      navigation.goBack();
      return;
    }

    let active = true;
    joinTeam(teamId, user.id)
      .then(() => {
        if (active) {
          navigation.replace("TeamDetail", { teamId });
        }
      })
      .catch((e) => {
        if (active) {
          const msg = (e as Error)?.message || "";
          if (msg.includes("already") || msg.includes("déjà") || msg.includes("unique")) {
            navigation.replace("TeamDetail", { teamId });
          } else {
            Alert.alert("Erreur", msg || "Impossible de rejoindre le groupe.", [
              { text: "OK", onPress: () => navigation.goBack() },
            ]);
          }
        }
      });
    return () => {
      active = false;
    };
  }, [teamId, user?.id, navigation]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={Color.colorWhite} />
      <Text style={styles.text}>Rejoindre le groupe...</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Color.colorGray100,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  text: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
  },
});

export default JoinTeamScreen;
