import React, { useMemo } from "react";
import { StyleSheet, View, Text, Pressable } from "react-native";
import { Image } from "expo-image";
import Arrow from "../../assets/right-arrow.svg";
import { getTeamLogoSource } from "../utils/teamLogos";
import {
  Padding,
  Color,
  Border,
  Width,
  Height,
  Gap,
  BoxShadow,
  FontSize,
  FontFamily,
} from "../../GlobalStyles";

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
  const logoSource = getTeamLogoSource(logoId);
  const showLogo =
    logoSource ??
    (showImage1Icon ? require("../../assets/image-11.png") : null);
  const component2Style = useMemo(() => {
    return {
      ...getStyleValue("position", component2Position),
      ...getStyleValue("top", component2Top),
      ...getStyleValue("left", component2Left),
    };
  }, [component2Position, component2Top, component2Left]);

  return (
    <Pressable
      style={[styles.component2, component2Style]}
      onPress={onComponent2Press}
    >
      {hasUnread && <View style={styles.unreadBadge} />}
      <View
        style={[
          styles.texte,
          styles.texteFlexBox,
          { paddingLeft: Padding.padding_12 },
        ]}
      >
        <View style={[styles.rectangleParent]}>
          {!!showLogo && (
            <Image
              style={styles.image1Icon}
              contentFit={logoSource ? "contain" : "cover"}
              source={logoSource || require("../../assets/image-11.png")}
            />
          )}
        </View>
        <View style={[styles.frameParent, styles.texteFlexBox]}>
          <View style={styles.frameGroup}>
            <View style={[styles.frameContainer, styles.nameLayout]}>
              <View style={[styles.nameWrapper, styles.nameLayout]}>
                {onNamePress ? (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      onNamePress();
                    }}
                    style={styles.namePressable}
                  >
                    <Text style={[styles.name, styles.namePosition]}>
                      {name1}
                    </Text>
                  </Pressable>
                ) : (
                  <Text style={[styles.name, styles.namePosition]}>
                    {name1}
                  </Text>
                )}
              </View>
              <View style={[styles.frameItem, styles.descLayout]} />
            </View>
            <View style={[styles.descWrapper, styles.descLayout]}>
              <Text style={[styles.desc, styles.descLayout]}>{desc}</Text>
            </View>
          </View>
          <Arrow
            style={styles.frameIcon}
            width={Width.width_24}
            height={Height.height_24}
          />
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  texteFlexBox: {
    flexDirection: "row",
    alignItems: "center",
  },
  frameChildPosition: {
    left: 0,
    top: 0,
  },
  nameLayout: {
    height: Height.height_17,
    position: "absolute",
  },
  namePosition: {
    fontFamily: FontFamily.ntfGrantBold,
    fontSize: FontSize.fs_17,
    textAlign: "left",
    color: Color.colorWhite,
    left: 0,
    top: 0,
  },
  descLayout: {
    fontFamily: FontFamily.ntfGrant,
    fontSize: FontSize.fs_11,
    height: Height.height_13,
    position: "absolute",
  },
  component2: {
    backgroundColor: Color.colorGray200,
    borderRadius: Border.br_20,
    width: "auto",
    height: Height.height_60,
    gap: Gap.gap_10,
    zIndex: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  texte: {
    alignSelf: "stretch",
    justifyContent: "space-between",
    gap: Gap.gap_15,
    paddingVertical: Padding.padding_0,
    paddingHorizontal: Padding.padding_8,
  },
  rectangleParent: {
    elevation: 1,
  },
  frameChild: {
    display: "none",
    position: "absolute",
    backgroundColor: Color.colorCrimson,
    borderRadius: Border.br_6,
    width: Width.width_45,
    height: Height.height_30,
  },
  image1Icon: {
    width: Width.width_40,
    height: Height.height_40,
  },
  frameParent: {
    justifyContent: "flex-start",
    flexWrap: "wrap",
    alignContent: "center",
  },
  frameGroup: {
    width: Width.width_292,
    height: Height.height_30,
  },
  frameContainer: {
    width: Width.width_286,
    left: 0,
    top: 0,
  },
  nameWrapper: {
    width: Width.width_235,
    left: 0,
    top: 0,
  },
  namePressable: {
    alignSelf: "stretch",
  },
  name: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    width: Width.width_238,
    height: Height.height_17,
    position: "absolute",
  },
  frameItem: {
    left: 218,
    width: Width.width_68,
    top: 0,
  },
  descWrapper: {
    top: 17,
    width: Width.width_286,
    left: 0,
  },
  desc: {
    fontSize: FontSize.fs_11,
    fontFamily: FontFamily.interRegular,
    width: Width.width_306,
    textAlign: "left",
    color: Color.colorWhite,
    left: 0,
    top: 0,
  },
  frameIcon: {
    height: Height.height_24,
    width: Width.width_24,
    color: Color.colorWhite,
    right: 30,
  },
  component2Child: {
    width: Width.width_301,
    height: Height.height_1,
    borderStyle: "solid",
    borderColor: Color.colorGray500,
    borderTopWidth: 1,
  },
  unreadBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Color.colorCrimson,
    zIndex: 10,
  },
});

export default TeamCard;
