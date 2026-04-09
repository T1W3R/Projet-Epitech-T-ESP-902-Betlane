import * as React from "react";
import { StyleSheet, View, Text, Pressable, Alert } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import Header from "../components/Header";
import { FontFamily, FontSize } from "../../GlobalStyles";
import Spinner from "../components/Spinner";
import { ChevronLeft } from "lucide-react-native";
import { joinTeam } from "../services/teamService";
import { useAuth } from "../store/auth/AuthContext";
import { useTheme } from "../store/theme/ThemeContext";

type QRScannerScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  "QRScanner"
>;

const JOIN_URL_PREFIX = "betlane://join/team/";

const QRScannerScreen = () => {
  const navigation = useNavigation<QRScannerScreenNavigationProp>();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = React.useState(false);
  const { user } = useAuth();
  const { colors } = useTheme();

  const handleBarCodeScanned = React.useCallback(
    async ({ data }: { type: string; data: string }) => {
      if (scanned) return;
      if (!data.startsWith(JOIN_URL_PREFIX)) return;

      setScanned(true);
      const teamId = data.replace(JOIN_URL_PREFIX, "").trim();
      if (!teamId) {
        setScanned(false);
        return;
      }

      if (!user?.id) {
        Alert.alert(
          "Erreur",
          "Vous devez être connecté pour rejoindre un groupe.",
        );
        setScanned(false);
        return;
      }

      try {
        await joinTeam(teamId, user.id);
        Alert.alert("Succès", "Vous avez rejoint le groupe !", [
          {
            text: "OK",
            onPress: () => {
              navigation.replace("TeamDetail", { teamId });
            },
          },
        ]);
      } catch (e) {
        Alert.alert(
          "Erreur",
          (e as Error)?.message || "Impossible de rejoindre le groupe.",
        );
        setScanned(false);
      }
    },
    [scanned, user?.id, navigation],
  );

  const dynamicStyles = React.useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.colorGray100,
    },
    title: {
      fontSize: FontSize.fs_26,
      fontFamily: FontFamily.ntfGrantBold,
      color: colors.colorWhite,
    },
    permissionText: {
      fontSize: FontSize.fs_16,
      fontFamily: FontFamily.interRegular,
      color: colors.colorWhite,
      textAlign: "center",
      marginBottom: 24,
    },
    permissionBtn: {
      backgroundColor: colors.colorCrimson,
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 8,
    },
    permissionBtnText: {
      fontSize: FontSize.fs_16,
      fontFamily: FontFamily.interSemiBold,
      color: colors.colorWhite,
    },
    scanFrame: {
      width: 260,
      height: 260,
      borderWidth: 2,
      borderColor: colors.colorWhite,
      borderRadius: 16,
      backgroundColor: "transparent",
    },
    hint: {
      position: "absolute",
      bottom: 80,
      fontSize: FontSize.fs_14,
      fontFamily: FontFamily.interRegular,
      color: colors.colorWhite,
      textAlign: "center",
      paddingHorizontal: 24,
    },
  }), [colors]);

  if (!permission) {
    return (
      <View style={dynamicStyles.container}>
        <Header
          leftButton={
            <Pressable onPress={() => navigation.goBack()}>
              <ChevronLeft size={24} color={colors.colorWhite} />
            </Pressable>
          }
          centerContent={<Text style={dynamicStyles.title}>Scanner QR</Text>}
        />
        <View style={staticStyles.centerContent}>
          <Spinner size={48} />
        </View>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={dynamicStyles.container}>
        <Header
          leftButton={
            <Pressable onPress={() => navigation.goBack()}>
              <ChevronLeft size={24} color={colors.colorWhite} />
            </Pressable>
          }
          centerContent={<Text style={dynamicStyles.title}>Scanner QR</Text>}
        />
        <View style={staticStyles.centerContent}>
          <Text style={dynamicStyles.permissionText}>
            L'accès à la caméra est nécessaire pour scanner les QR codes.
          </Text>
          <Pressable style={dynamicStyles.permissionBtn} onPress={requestPermission}>
            <Text style={dynamicStyles.permissionBtnText}>Autoriser la caméra</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={dynamicStyles.container}>
      <Header
        leftButton={
          <Pressable onPress={() => navigation.goBack()}>
            <ChevronLeft size={24} color={colors.colorWhite} />
          </Pressable>
        }
        centerContent={<Text style={dynamicStyles.title}>Scanner QR</Text>}
      />
      <View style={staticStyles.cameraContainer}>
        <CameraView
          style={staticStyles.camera}
          facing="back"
          barcodeScannerSettings={{
            barcodeTypes: ["qr"],
          }}
          onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
        />
        <View style={staticStyles.overlay}>
          <View style={dynamicStyles.scanFrame} />
          <Text style={dynamicStyles.hint}>
            Scannez le QR code d'un groupe pour le rejoindre
          </Text>
        </View>
      </View>
    </View>
  );
};

const staticStyles = StyleSheet.create({
  centerContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  cameraContainer: {
    flex: 1,
    position: "relative",
  },
  camera: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
  },
});

export default QRScannerScreen;
