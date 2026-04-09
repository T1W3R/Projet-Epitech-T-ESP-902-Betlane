import * as React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Width,
  Height,
  Padding,
  Gap,
  FontSize,
  FontFamily,
} from "../../GlobalStyles";
import { useTheme } from "../store/theme/ThemeContext";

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
  const { colors } = useTheme();
  const headerHeight = insets.top + HEADER_CONTENT_HEIGHT;

  const dynamicStyles = React.useMemo(
    () => ({
      header: {
        backgroundColor: colors.colorGray200,
      },
    }),
    [colors]
  );

  return (
    <View
      style={[
        styles.header,
        dynamicStyles.header,
        { height: headerHeight + 5, paddingTop: insets.top },
      ]}
    >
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
    // backgroundColor set dynamically via useTheme
    fontFamily: FontFamily.ntfGrantBold,
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 0,
  },
  frameWrapper: {
    width: 50,
    height: 31,
    paddingLeft: Padding.padding_18,
    justifyContent: "center",
    alignItems: "flex-start",
  },
  frameParent: {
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
    justifyContent: "center",
    alignItems: "flex-end",
  },
});

export default Header;
