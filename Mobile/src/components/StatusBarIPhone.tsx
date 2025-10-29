import React, { useMemo } from "react";
import { Text, StyleSheet, View } from "react-native";
import CellularConnection from "../../assets/Cellular-Connection.svg";
import Wifi from "../../assets/Wifi.svg";
import Cap from "../../assets/Cap.svg";
import {
  Width,
  Height,
  Padding,
  Gap,
  FontSize,
  LineHeight,
  FontFamily,
  Color,
  Border,
  Opacity,
} from "../../GlobalStyles";

export type StatusBarIPhoneType = {
  /** Variant props */
  background?: boolean;

  /** Style props */
  statusBarIPhonePosition?: string;
  statusBarIPhoneMarginLeft?: number | string;
  statusBarIPhoneTop?: number | string;
  statusBarIPhoneLeft?: number | string;
};

const getStyleValue = (key: string, value: string | number | undefined) => {
  if (value === undefined) return;
  return { [key]: value === "unset" ? undefined : value };
};
const StatusBarIPhone = ({
  background = false,
  statusBarIPhonePosition,
  statusBarIPhoneMarginLeft,
  statusBarIPhoneTop,
  statusBarIPhoneLeft,
}: StatusBarIPhoneType) => {
  const statusBarIPhoneStyle = useMemo(() => {
    return {
      ...getStyleValue("position", statusBarIPhonePosition),
      ...getStyleValue("marginLeft", statusBarIPhoneMarginLeft),
      ...getStyleValue("top", statusBarIPhoneTop),
      ...getStyleValue("left", statusBarIPhoneLeft),
    };
  }, [
    statusBarIPhonePosition,
    statusBarIPhoneMarginLeft,
    statusBarIPhoneTop,
    statusBarIPhoneLeft,
  ]);

  return <View style={[styles.statusBarIphone, statusBarIPhoneStyle]}></View>;
};

const styles = StyleSheet.create({
  timeFlexBox: {
    justifyContent: "center",
    flex: 1,
    alignItems: "center",
    flexDirection: "row",
  },
  borderPosition: {
    left: "50%",
    position: "absolute",
  },
  statusBarIphone: {
    width: Width.width_402,
    height: Height.height_50,
    paddingTop: Padding.padding_21,
  },
  statusBar: {
    alignSelf: "stretch",
    justifyContent: "space-between",
    gap: Gap.gap_0,
    alignItems: "center",
    flexDirection: "row",
  },
  time: {
    paddingLeft: Padding.padding_16,
    paddingRight: Padding.padding_6,
  },
  statusBarIphoneTime: {
    height: Height.height_22,
    width: Width.width_40,
    fontSize: FontSize.fs_17,
    lineHeight: LineHeight.lh_22,
    fontWeight: "600",
    fontFamily: FontFamily.interSemiBold,
    textAlign: "center",
    color: Color.colorWhite,
  },
  dynamicIslandSpacer: {
    height: Height.height_10,
    width: Width.width_124,
  },
  levels: {
    paddingLeft: Padding.padding_6,
    paddingRight: Padding.padding_16,
    gap: Gap.gap_7,
  },
  cellularConnectionIcon: {
    height: Height.height_12_23,
    width: Width.width_19_2,
    color: Color.colorWhite,
  },
  wifiIcon: {
    height: Height.height_12_33,
    width: Width.width_17_14,
    color: Color.colorWhite,
  },
  battery: {
    height: Height.height_13,
    width: Width.width_27_33,
  },
  border: {
    height: "100%",
    marginLeft: -13.65,
    top: "0%",
    bottom: "0%",
    borderRadius: Border.br_4_3,
    borderStyle: "solid",
    borderColor: Color.colorWhite,
    borderWidth: 1,
    width: Width.width_25,
    opacity: Opacity.opacity_0_35,
  },
  capIcon: {
    height: "31.54%",
    marginLeft: 12.35,
    top: "36.92%",
    bottom: "31.54%",
    maxHeight: "100%",
    width: Width.width_1_33,
    color: Color.colorWhite,
  },
  capacity: {
    height: "69.23%",
    marginLeft: -11.65,
    top: "15.38%",
    bottom: "15.38%",
    borderRadius: Border.br_2_5,
    backgroundColor: Color.colorWhite,
    width: Width.width_21,
  },
});

export default StatusBarIPhone;
