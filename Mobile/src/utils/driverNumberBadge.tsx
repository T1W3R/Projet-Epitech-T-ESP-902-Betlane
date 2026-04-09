import * as React from "react";
import { View, Text, StyleSheet } from "react-native";
import { FontFamily, FontSize, Padding } from "../../GlobalStyles";
import { useTheme } from "../store/theme/ThemeContext";

export type DriverNumberBadgeProps = {
  number: number;
  teamColor?: string;
};

/**
 * Badge affichant le numéro du pilote avec la typo style F1 (Driver-Bold).
 * Fond couleur écurie, comme les numéros sur les monoplaces.
 */
export const DriverNumberBadge: React.FC<DriverNumberBadgeProps> = ({
  number,
  teamColor,
}) => {
  const { colors } = useTheme();

  const dynamicStyles = React.useMemo(
    () => ({
      badge: {
        backgroundColor: teamColor || colors.colorGray400,
      },
      numberText: {
        color: colors.colorWhite,
      },
    }),
    [colors, teamColor]
  );

  return (
    <View style={[styles.badge, dynamicStyles.badge]}>
      <Text style={[styles.numberText, dynamicStyles.numberText]}>{number}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    minWidth: 32,
    height: 32,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Padding.padding_6,
  },
  numberText: {
    fontSize: FontSize.fs_17,
    fontFamily: FontFamily.driverBold,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
});
