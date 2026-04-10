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
  Color,
  FontFamily,
  FontSize,
  Padding,
  Border,
} from "../../GlobalStyles";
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
        <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>
              Rejoindre le groupe
            </Text>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={12}>
              <X size={24} color={Color.colorWhite} />
            </Pressable>
          </View>
          <View style={styles.qrContainer}>
            <QRCode value={joinUrl} size={200} color={Color.colorGray100} backgroundColor={Color.colorWhite} />
          </View>
          <Pressable onPress={handleShare} style={styles.linkContainer}>
            <Text style={styles.linkLabel}>Lien pour rejoindre :</Text>
            <Text style={styles.linkText} numberOfLines={2}>
              {joinUrl}
            </Text>
            <Text style={styles.linkHint}>Appuyez pour partager</Text>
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
    backgroundColor: Color.colorGray200,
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
    color: Color.colorWhite,
  },
  closeBtn: {
    padding: 4,
  },
  qrContainer: {
    alignItems: "center",
    justifyContent: "center",
    padding: Padding.padding_16,
    backgroundColor: Color.colorWhite,
    borderRadius: Border.br_6,
    marginBottom: 20,
  },
  linkContainer: {
    padding: Padding.padding_12,
    backgroundColor: Color.colorGray300,
    borderRadius: Border.br_6,
  },
  linkLabel: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
    marginBottom: 4,
  },
  linkText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
  },
  linkHint: {
    fontSize: FontSize.fs_11,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
    marginTop: 6,
  },
});

export default JoinGroupQRModal;
