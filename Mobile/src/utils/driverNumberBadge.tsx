import * as React from "react";
import { View, Text, StyleSheet } from "react-native";
import { FontFamily, FontSize, Color, Padding } from "../../GlobalStyles";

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
}) => (
  <View
    style={[
      styles.badge,
      { backgroundColor: teamColor || Color.colorGray400 },
    ]}
  >
    <Text style={styles.numberText}>{number}</Text>
  </View>
);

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
    color: Color.colorWhite,
    letterSpacing: 0.5,
  },
});
