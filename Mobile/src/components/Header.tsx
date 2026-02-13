import * as React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Width,
  Height,
  Color,
  Padding,
  Gap,
  FontSize,
  FontFamily,
} from "../../GlobalStyles";

export type HeaderProps = {
  leftButton?: React.ReactElement | React.ReactNode;
  centerContent?: React.ReactElement | React.ReactNode;
  rightButton?: React.ReactElement | React.ReactNode;
};

const HEADER_CONTENT_HEIGHT = 57;

const Header: React.FC<HeaderProps> = ({
  leftButton,
  centerContent,
  rightButton,
}) => {
  const insets = useSafeAreaInsets();
  const headerHeight = insets.top + HEADER_CONTENT_HEIGHT;

  return (
    <View style={[styles.header, { height: headerHeight, paddingTop: insets.top }]}>
      <View style={[styles.frameWrapper, styles.frameFlexBox]}>
        {leftButton}
      </View>

      {centerContent && <View style={styles.frameParent}>{centerContent}</View>}

      <View style={[styles.frameFrame, styles.frameFlexBox]}>
        {rightButton}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  frameFlexBox: {
    justifyContent: "flex-end",
    width: Width.width_24,
  },
  frameIconLayout: {
    height: Height.height_24,
    width: Width.width_24,
  },
  header: {
    width: "100%",
    backgroundColor: Color.colorGray200,
    fontFamily: FontFamily.ntfGrantBold,
    alignItems: "center",
    paddingBottom: Padding.padding_15,
    flexDirection: "row",
    justifyContent: "space-between",
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
  },
  frameWrapper: {
    width: 50,
    height: 31,
    paddingLeft: Padding.padding_18,
    paddingBottom: Padding.padding_7,
    alignItems: "flex-start",
  },
  frameParent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: Gap.gap_5,
    height: 42,
    flexDirection: "row",
  },
  frameFrame: {
    width: 50,
    height: Height.height_33,
    paddingRight: Padding.padding_11,
    paddingBottom: 9,
    alignItems: "flex-end",
  },
});

export default Header;
