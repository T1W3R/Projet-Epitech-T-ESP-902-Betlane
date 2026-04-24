import * as React from "react";
import { StyleSheet, View, Text, Pressable, Alert } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../types";
import Header from "../components/Header";
import { Color, FontFamily, FontSize } from "../../GlobalStyles";
import Spinner from "../components/Spinner";
import { ChevronLeft } from "lucide-react-native";
import { joinTeam } from "../services/teamService";
import { useAuth } from "../store/auth/AuthContext";
type QRScannerScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  "QRScanner"
>;

const JOIN_URL_PREFIX = "betlane://join/team/";

const QRScannerScreen = () => {
  const navigation = useNavigation<QRScannerScreenNavigationProp>();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = React.useState(false);
  /** Verrou synchrone : la caméra envoie plusieurs callbacks avant le 1er re-render ; `scanned` seul ne suffit pas. */
  const joinInFlightRef = React.useRef(false);
  const { user } = useAuth();

  const handleBarCodeScanned = React.useCallback(
    async ({ data }: { type: string; data: string }) => {
      if (joinInFlightRef.current) return;
      if (!data.startsWith(JOIN_URL_PREFIX)) return;

      joinInFlightRef.current = true;
      setScanned(true);
      const teamId = data.replace(JOIN_URL_PREFIX, "").trim();
      if (!teamId) {
        joinInFlightRef.current = false;
        setScanned(false);
        return;
      }

      if (!user?.id) {
        Alert.alert(
          "Erreur",
          "Vous devez être connecté pour rejoindre un groupe.",
        );
        joinInFlightRef.current = false;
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
        joinInFlightRef.current = false;
        setScanned(false);
      }
    },
    [user?.id, navigation],
  );

  if (!permission) {
    return (
      <View style={styles.container}>
        <Header
          leftButton={
            <Pressable onPress={() => navigation.goBack()}>
              <ChevronLeft size={24} color={Color.colorWhite} />
            </Pressable>
          }
          centerContent={<Text style={styles.title}>Scanner QR</Text>}
        />
        <View style={styles.centerContent}>
          <Spinner size={48} />
        </View>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Header
          leftButton={
            <Pressable onPress={() => navigation.goBack()}>
              <ChevronLeft size={24} color={Color.colorWhite} />
            </Pressable>
          }
          centerContent={<Text style={styles.title}>Scanner QR</Text>}
        />
        <View style={styles.centerContent}>
          <Text style={styles.permissionText}>
            L'accès à la caméra est nécessaire pour scanner les QR codes.
          </Text>
          <Pressable style={styles.permissionBtn} onPress={requestPermission}>
            <Text style={styles.permissionBtnText}>Autoriser la caméra</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header
        leftButton={
          <Pressable onPress={() => navigation.goBack()}>
            <ChevronLeft size={24} color={Color.colorWhite} />
          </Pressable>
        }
        centerContent={<Text style={styles.title}>Scanner QR</Text>}
      />
      <View style={styles.cameraContainer}>
        <CameraView
          style={styles.camera}
          facing="back"
          barcodeScannerSettings={{
            barcodeTypes: ["qr"],
          }}
          onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
        />
        <View style={styles.overlay}>
          <View style={styles.scanFrame} />
          <Text style={styles.hint}>
            Scannez le QR code d'un groupe pour le rejoindre
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Color.colorGray100,
  },
  title: {
    fontSize: FontSize.fs_26,
    fontFamily: FontFamily.ntfGrantBold,
    color: Color.colorWhite,
  },
  centerContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  permissionText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
    textAlign: "center",
    marginBottom: 24,
  },
  permissionBtn: {
    backgroundColor: Color.colorCrimson,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  permissionBtnText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorWhite,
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
  scanFrame: {
    width: 260,
    height: 260,
    borderWidth: 2,
    borderColor: Color.colorWhite,
    borderRadius: 16,
    backgroundColor: "transparent",
  },
  hint: {
    position: "absolute",
    bottom: 80,
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
    textAlign: "center",
    paddingHorizontal: 24,
  },
});

export default QRScannerScreen;
