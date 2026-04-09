import * as React from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  Modal,
  Share,
  Platform,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import {
  FontFamily,
  FontSize,
  Padding,
  Border,
} from "../../GlobalStyles";
import { useTheme } from "../store/theme/ThemeContext";
import { X } from "lucide-react-native";

export const getJoinGroupUrl = (teamId: string) =>
  `betlane://join/team/${teamId}`;

type JoinGroupQRModalProps = {
  visible: boolean;
  onClose: () => void;
  teamId: string;
  teamName?: string;
};

const JoinGroupQRModal: React.FC<JoinGroupQRModalProps> = ({
  visible,
  onClose,
  teamId,
  teamName,
}) => {
  const { colors } = useTheme();
  const joinUrl = getJoinGroupUrl(teamId);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Rejoins le groupe ${teamName || "F1mates"} ! ${joinUrl}`,
        url: Platform.OS === "ios" ? joinUrl : undefined,
        title: `Rejoindre ${teamName || "le groupe"}`,
      });
    } catch {
      // User cancelled or error
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.modalContent, { backgroundColor: colors.colorGray200 }]} onPress={(e) => e.stopPropagation()}>
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: colors.colorWhite }]}>
              Rejoindre le groupe
            </Text>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={12}>
              <X size={24} color={colors.colorWhite} />
            </Pressable>
          </View>
          <View style={styles.qrContainer}>
            <QRCode value={joinUrl} size={200} color={colors.colorGray100} backgroundColor="#ffffff" />
          </View>
          <Pressable onPress={handleShare} style={[styles.linkContainer, { backgroundColor: colors.colorGray300 }]}>
            <Text style={[styles.linkLabel, { color: colors.colorGray500 }]}>Lien pour rejoindre :</Text>
            <Text style={[styles.linkText, { color: colors.colorWhite }]} numberOfLines={2}>
              {joinUrl}
            </Text>
            <Text style={[styles.linkHint, { color: colors.colorGray500 }]}>Appuyez pour partager</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
    padding: Padding.padding_24,
  },
  modalContent: {
    borderRadius: Border.br_20,
    padding: Padding.padding_24,
    width: "100%",
    maxWidth: 340,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  title: {
    fontSize: FontSize.fs_20,
    fontFamily: FontFamily.ntfGrantBold,
  },
  closeBtn: {
    padding: 4,
  },
  qrContainer: {
    alignItems: "center",
    justifyContent: "center",
    padding: Padding.padding_16,
    backgroundColor: "#ffffff",
    borderRadius: Border.br_6,
    marginBottom: 20,
  },
  linkContainer: {
    padding: Padding.padding_12,
    borderRadius: Border.br_6,
  },
  linkLabel: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interRegular,
    marginBottom: 4,
  },
  linkText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
  },
  linkHint: {
    fontSize: FontSize.fs_11,
    fontFamily: FontFamily.interRegular,
    marginTop: 6,
  },
});

export default JoinGroupQRModal;
