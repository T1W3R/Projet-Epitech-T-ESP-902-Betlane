import React, { useMemo } from "react";
import { StyleSheet, View, Text, Pressable } from "react-native";
import { Image } from "expo-image";
import Arrow from "../../assets/right-arrow.svg";
import { getTeamLogoSource } from "../utils/teamLogos";
import {
  Padding,
  Border,
  Width,
  Height,
  FontSize,
  FontFamily,
} from "../../GlobalStyles";
import { useTheme } from "../store/theme/ThemeContext";

export type ComponentType = {
  showImage1Icon?: boolean;
  logoId?: string | null;
  name1?: string;
  desc?: string;
  hasUnread?: boolean;

  /** Style props */
  component2Position?: string;
  component2Top?: number | string;
  component2Left?: number | string;
  frameViewBackgroundColor?: string;
  rectangleViewBackgroundColor?: string;

  /** Action props */
  onComponent2Press?: () => void;
  onNamePress?: () => void;
};

const getStyleValue = (key: string, value: string | number | undefined) => {
  if (value === undefined) return;
  return { [key]: value === "unset" ? undefined : value };
};
const TeamCard = ({
  onComponent2Press,
  onNamePress,
  component2Position,
  component2Top,
  component2Left,
  frameViewBackgroundColor,
  rectangleViewBackgroundColor,
  showImage1Icon,
  logoId,
  name1,
  desc,
  hasUnread,
}: ComponentType) => {
  const { colors } = useTheme();
  const logoSource = getTeamLogoSource(logoId);
  const showLogo =
    logoSource ??
    (showImage1Icon ? require("../../assets/logo/ferrari.png") : null);
  const component2Style = useMemo(() => {
    return {
      ...getStyleValue("position", component2Position),
      ...getStyleValue("top", component2Top),
      ...getStyleValue("left", component2Left),
    };
  }, [component2Position, component2Top, component2Left]);

  return (
    <Pressable
      style={[styles.card, { backgroundColor: colors.colorGray200, borderColor: colors.colorGray400 }, component2Style]}
      onPress={onComponent2Press}
    >
      {hasUnread && <View style={[styles.unreadBadge, { backgroundColor: colors.colorCrimson }]} />}
      <View style={styles.cardRow}>
        {!!showLogo && (
          <View style={styles.logoContainer}>
            <Image
              style={styles.logo}
              contentFit={logoSource ? "contain" : "cover"}
              source={logoSource || require("../../assets/logo/ferrari.png")}
            />
          </View>
        )}
        <View style={styles.cardInfo}>
          {onNamePress ? (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onNamePress();
              }}
              style={styles.namePressable}
            >
              <Text style={[styles.cardName, { color: colors.colorWhite }, !desc && styles.cardNameNoDesc]}>
                {name1}
              </Text>
            </Pressable>
          ) : (
            <Text style={[styles.cardName, { color: colors.colorWhite }, !desc && styles.cardNameNoDesc]}>
              {name1}
            </Text>
          )}
          {desc ? (
            <Text style={[styles.cardDesc, { color: colors.colorGray500 }]} numberOfLines={1}>
              {desc}
            </Text>
          ) : null}
        </View>
        <Arrow
          style={styles.arrow}
          width={Width.width_24}
          height={Height.height_24}
          color={colors.colorWhite}
        />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: Border.br_6,
    padding: Padding.padding_16,
    borderWidth: 1,
    position: "relative",
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_16,
  },
  logoContainer: {
    width: 40,
    height: 40,
    borderRadius: Border.br_6,
    overflow: "hidden",
  },
  logo: {
    width: 40,
    height: 40,
  },
  cardInfo: {
    flex: 1,
    minWidth: 0,
  },
  namePressable: {
    alignSelf: "flex-start",
  },
  cardName: {
    fontSize: FontSize.fs_17,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    marginBottom: Padding.padding_4,
  },
  cardNameNoDesc: {
    marginBottom: 0,
  },
  cardDesc: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
  },
  arrow: {
    height: Height.height_24,
    width: Width.width_24,
  },
  unreadBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    zIndex: 10,
  },
});

export default TeamCard;
