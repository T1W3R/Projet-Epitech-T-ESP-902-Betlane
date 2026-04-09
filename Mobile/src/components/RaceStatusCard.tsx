import * as React from "react";
import { StyleSheet, View, Text } from "react-native";
import { Image } from "expo-image";
import {
  Border,
  Width,
  FontFamily,
  Padding,
  Height,
  FontSize,
} from "../../GlobalStyles";
import { useTheme } from "../store/theme/ThemeContext";
import { Background } from "@react-navigation/elements";

interface RaceStatusCardProps {
  stageLabel?: string;
  status?: "green" | "yellow" | "red" | "vsc" | "sc" | "checkered";
  reason?: string;
  raceDate?: string;
  raceName?: string;
  raceTime?: string;
}

const RaceStatusCard: React.FC<RaceStatusCardProps> = ({
  stageLabel = "RACE",
  status = "green",
  reason,
  raceDate,
  raceName,
  raceTime,
}) => {
  const { colors } = useTheme();
  // Si une date est fournie, on affiche le mode "date" au lieu du mode "status"
  const isDateMode = !!raceDate;

  const getStatusConfig = () => {
    if (isDateMode) {
      const date = new Date(raceDate);
      const formattedDate = date.toLocaleDateString("fr-FR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      const displayTime =
        raceTime ||
        date.toLocaleTimeString("fr-FR", {
          hour: "2-digit",
          minute: "2-digit",
        });
      return {
        flagText: formattedDate.toUpperCase(),
        statusText: `${displayTime} UTC`,
        backgroundColor: "#ffffff",
      };
    }
    switch (status) {
      case "yellow":
        return {
          flagText: "YELLOW FLAG",
          statusText: "Course ralentie",
          backgroundColor: colors.colorGold,
        };
      case "red":
        return {
          flagText: "RED FLAG",
          statusText: "Course arrêtée",
          backgroundColor: "#D11C20",
        };
      case "sc":
        return {
          flagText: "SAFETY CAR",
          statusText: "Safety Car en piste",
          backgroundColor: "#FF8700",
        };
      case "vsc":
        return {
          flagText: "VSC",
          statusText: "Virtual Safety Car",
          backgroundColor: "#FFD700",
        };
      case "checkered":
        return {
          flagText: "CHECKERED FLAG",
          statusText: "Course terminée",
          backgroundColor: "#ffffff",
          image: require("../../assets/finished.png"),
        };
      default:
        return {
          flagText: "GREEN FLAG",
          statusText: "Track Clear",
          backgroundColor: colors.colorMediumseagreen,
        };
    }
  };

  const config = getStatusConfig();
  return (
    <View style={styles.flagContainerParent}>
      <View style={[styles.flagContainer, styles.flagContainerLayout, { backgroundColor: colors.colorGray200 }]}>
        <View style={[styles.flagContainerChild, styles.flagContainerLayout]} />
        <View style={styles.image17Wrapper}>
          <Image
            style={[styles.image17Icon]}
            contentFit="cover"
            source={require("../../assets/f1-logo.png")}
          />
        </View>
        <Text style={styles.race}>FLAGS</Text>
      </View>
      <View
        style={[
          styles.flagInfo,
          styles.flagLayout,
          { backgroundColor: config.backgroundColor },
        ]}
      >
        {config.image && (
          <Image
            style={styles.backgroundImage}
            contentFit="cover"
            source={config.image}
          />
        )}
        <View style={[styles.flagInfoChild, styles.flagLayout]} />
        <View style={styles.greenFlagParent}>
          <Text style={[styles.greenFlag, styles.greenFlagFlexBox, { color: colors.colorGray200 }]}>
            {config.flagText}
          </Text>
          <Text style={[styles.trackClear, styles.greenFlagFlexBox, { color: colors.colorGray200 }]}>
            {reason || config.statusText}
          </Text>
        </View>
        <View style={styles.image18Wrapper}>
          <Image
            style={[styles.image18Icon]}
            contentFit="cover"
            source={
              status === "sc" || status === "vsc"
                ? require("../../assets/safetycar.png")
                : require("../../assets/flag.png")
            }
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flagContainerLayout: {
    borderTopRightRadius: Border.br_20,
    borderTopLeftRadius: Border.br_20,
    height: 55,
    width: "100%",
  },
  flagLayout: {
    borderBottomLeftRadius: Border.br_20,
    borderBottomRightRadius: Border.br_20,
    height: 82,
    width: "100%",
  },
  greenFlagFlexBox: {
    textAlign: "left",
    fontFamily: FontFamily.ntfGrantBold,
  },
  flagContainerParent: {
    height: 137,
    zIndex: 1,
    width: "100%",
  },
  flagContainer: {
    paddingLeft: Padding.padding_24,
    paddingRight: Padding.padding_18,
    paddingBottom: 5,
    gap: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  flagContainerChild: {
    display: "none",
  },
  image17Wrapper: {
    height: 23,
    paddingTop: Padding.padding_1,
    width: Width.width_69,
  },
  image17Icon: {
    zIndex: 1,
    height: Height.height_22,
    width: Width.width_69,
  },
  race: {
    fontSize: FontSize.fs_16,
    letterSpacing: 1.2,
    fontFamily: FontFamily.ntfGrant,
    zIndex: 1,
    color: "#ffffff",
    textAlign: "center",
    fontWeight: "600",
  },
  flagInfo: {
    paddingLeft: 23,
    paddingTop: 6,
    paddingRight: 22,
    paddingBottom: 4,
    gap: 10,
    zIndex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  flagInfoChild: {
    display: "none",
  },
  greenFlagParent: {
    gap: 4,
    zIndex: 2,
  },
  greenFlag: {
    fontSize: FontSize.fs_21,
    letterSpacing: 2,
    lineHeight: 20,
    fontWeight: "700",
    zIndex: 2,
  },
  trackClear: {
    fontSize: FontSize.fs_11,
    letterSpacing: 1.2,
    fontFamily: FontFamily.ntfGrant,
    fontStyle: "italic",
    zIndex: 2,
  },
  image18Wrapper: {
    height: 49,
    width: 35,
    zIndex: 2,
  },
  image18Icon: {
    height: 35,
    width: 35,
    zIndex: 2,
  },
  backgroundImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: 82,
    zIndex: 0,
    opacity: 0.3,
  },
});

export default RaceStatusCard;
