import * as React from "react";
import { StyleSheet, View, Text, Alert } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import { FontFamily, FontSize } from "../../GlobalStyles";
import Spinner from "../components/Spinner";
import { joinTeam } from "../services/teamService";
import { useAuth } from "../store/auth/AuthContext";
import { useTheme } from "../store/theme/ThemeContext";

type JoinTeamScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  "JoinTeam"
>;

const JoinTeamScreen = () => {
  const navigation = useNavigation<JoinTeamScreenNavigationProp>();
  const route = useRoute();
  const { teamId } = route.params as { teamId: string };
  const { user } = useAuth();
  const { colors } = useTheme();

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

  const dynamicStyles = React.useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.colorGray100,
      justifyContent: "center",
      alignItems: "center",
      gap: 16,
    },
    text: {
      fontSize: FontSize.fs_16,
      fontFamily: FontFamily.interRegular,
      color: colors.colorWhite,
    },
  }), [colors]);

  return (
    <View style={dynamicStyles.container}>
      <Spinner size={48} />
      <Text style={dynamicStyles.text}>Rejoindre le groupe...</Text>
    </View>
  );
};

export default JoinTeamScreen;
