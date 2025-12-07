import * as React from "react";
import { View, Pressable, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Color, FontFamily, FontSize, Padding, Border } from "../../../GlobalStyles";

export function ActionBar({ disabled, onPress }: { disabled?: boolean; onPress: () => void }) {
  return (
    <View style={styles.bar}>
      <Pressable style={[styles.button, disabled && styles.disabled]} onPress={onPress} disabled={disabled}>
        <Ionicons name="cash-outline" size={18} color={Color.colorGray100} />
        <Text style={styles.text}>Parier</Text>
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
    backgroundColor: Color.colorGold,
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_12,
    borderRadius: Border.br_20,
  },
  text: {
    color: Color.colorGray100,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_14,
    fontWeight: "600",
  },
  disabled: {
    opacity: 0.6,
  },
});


