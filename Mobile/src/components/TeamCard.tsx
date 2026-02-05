import React, { useMemo } from "react";
import { StyleSheet, View, Text, Pressable } from "react-native";
import { Image } from "expo-image";
import Frame2 from "../../assets/Frame2.svg";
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
  name1?: string;
  desc?: string;

  /** Style props */
  component2Position?: string;
  component2Top?: number | string;
  component2Left?: number | string;
  frameViewBackgroundColor?: string;
  rectangleViewBackgroundColor?: string;

  /** Action props */
  onComponent2Press?: () => void;
};

const getStyleValue = (key: string, value: string | number | undefined) => {
  if (value === undefined) return;
  return { [key]: value === "unset" ? undefined : value };
};
const TeamCard = ({
  onComponent2Press,
  component2Position,
  component2Top,
  component2Left,
  frameViewBackgroundColor,
  rectangleViewBackgroundColor,
  showImage1Icon,
  name1,
  desc,
}: ComponentType) => {
  const component2Style = useMemo(() => {
    return {
      ...getStyleValue("position", component2Position),
      ...getStyleValue("top", component2Top),
      ...getStyleValue("left", component2Left),
    };
  }, [component2Position, component2Top, component2Left]);

  const frameViewStyle = useMemo(() => {
    return {
      ...getStyleValue("backgroundColor", frameViewBackgroundColor),
    };
  }, [frameViewBackgroundColor]);

  const rectangleViewStyle = useMemo(() => {
    return {
      ...getStyleValue("backgroundColor", rectangleViewBackgroundColor),
    };
  }, [rectangleViewBackgroundColor]);

  return (
    <Pressable
      style={[styles.component2, styles.texteSpaceBlock, component2Style]}
      onPress={onComponent2Press}
    >
      <View style={[styles.texte, styles.texteFlexBox]}>
        <View
          style={[
            styles.rectangleParent,
            styles.frameChildLayout,
            frameViewStyle,
          ]}
        >
          <View
            style={[
              styles.frameChild,
              styles.frameChildPosition,
              rectangleViewStyle,
            ]}
          />
          {!!showImage1Icon && (
            <Image
              style={styles.image1Icon}
              contentFit="cover"
              source={require("../../assets/image-11.png")}
            />
          )}
        </View>
        <View style={[styles.frameParent, styles.texteFlexBox]}>
          <View style={styles.frameGroup}>
            <View style={[styles.frameContainer, styles.nameLayout]}>
              <View style={[styles.nameWrapper, styles.nameLayout]}>
                <Text style={[styles.name, styles.namePosition]}>{name1}</Text>
              </View>
              <View style={[styles.frameItem, styles.descLayout]} />
            </View>
            <View style={[styles.descWrapper, styles.descLayout]}>
              <Text style={[styles.desc, styles.descLayout]}>{desc}</Text>
            </View>
          </View>
          <Frame2
            style={styles.frameIcon}
            width={Width.width_24}
            height={Height.height_24}
          />
        </View>
      </View>
      <View style={styles.component2Child} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  texteSpaceBlock: {
    paddingVertical: Padding.padding_0,
    paddingHorizontal: Padding.padding_8,
  },
  texteFlexBox: {
    flexDirection: "row",
    alignItems: "center",
  },
  frameChildLayout: {
    backgroundColor: Color.colorCrimson,
    borderRadius: Border.br_6,
    width: Width.width_45,
    height: Height.height_30,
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
    textAlign: "left",
    color: Color.colorWhite,
    left: 0,
    top: 0,
  },
  descLayout: {
    height: Height.height_13,
    position: "absolute",
  },
  component2: {
    width: Width.width_393,
    height: Height.height_57,
    gap: Gap.gap_8,
    zIndex: 2,
    alignItems: "center",
    paddingHorizontal: Padding.padding_8,
  },
  texte: {
    alignSelf: "stretch",
    justifyContent: "space-between",
    gap: Gap.gap_6,
    paddingVertical: Padding.padding_0,
    paddingHorizontal: Padding.padding_8,
  },
  rectangleParent: {
    boxShadow: BoxShadow.shadow_drop,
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
    top: 3,
    left: 14,
    width: Width.width_18,
    height: Height.height_25,
    position: "absolute",
  },
  frameParent: {
    width: Width.width_310,
    justifyContent: "center",
    flexWrap: "wrap",
    alignContent: "center",
    paddingHorizontal: Padding.padding_0,
    paddingVertical: Padding.padding_10,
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
  name: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.undefined,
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
    marginLeft: -10,
    color: Color.colorWhite,
  },
  component2Child: {
    width: Width.width_301,
    height: Height.height_1,
    borderStyle: "solid",
    borderColor: Color.colorGray500,
    borderTopWidth: 1,
  },
});

export default TeamCard;
