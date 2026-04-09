import * as React from "react";
import { View, Pressable, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Padding, Border } from "../../../GlobalStyles";
import { useTheme } from "../../store/theme/ThemeContext";

export function ActionBar({ disabled, onPress }: { disabled?: boolean; onPress: () => void }) {
  const { colors } = useTheme();

  const dynamicStyles = React.useMemo(
    () => ({
      button: {
        backgroundColor: colors.colorGold,
      },
      text: {
        color: colors.colorGray100,
      },
    }),
    [colors]
  );

  return (
    <View style={styles.bar}>
      <Pressable style={[styles.button, dynamicStyles.button, disabled && styles.disabled]} onPress={onPress} disabled={disabled}>
        <Ionicons name="cash-outline" size={18} color={colors.colorGray100} />
        <Text style={[styles.text, dynamicStyles.text]}>Parier</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_8,
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_8,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_6,
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_12,
    borderRadius: Border.br_20,
  },
  text: {
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_14,
    fontWeight: "600",
  },
  disabled: {
    opacity: 0.6,
  },
});


