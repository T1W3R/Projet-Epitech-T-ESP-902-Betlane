import * as React from "react";
import { View, Pressable, Text, StyleSheet } from "react-native";
import {
  Color,
  FontFamily,
  FontSize,
  Padding,
  Border,
} from "../../../GlobalStyles";

export type MarketType = "winner" | "podium" | "top10" | null;

export function MarketChips({
  value = "winner",
  onChange,
}: {
  value: MarketType;
  onChange: (v: MarketType) => void;
}) {
  return (
    <View style={styles.row}>
      <Pressable
        style={[styles.chip, value === "winner" && styles.active]}
        onPress={() => onChange(value === "winner" ? null : "winner")}
      >
        <Text style={[styles.text, value === "winner" && styles.textActive]}>
          Vainqueur
        </Text>
      </Pressable>
      <Pressable
        style={[styles.chip, value === "podium" && styles.active]}
        onPress={() => onChange(value === "podium" ? null : "podium")}
      >
        <Text style={[styles.text, value === "podium" && styles.textActive]}>
          Podium
        </Text>
      </Pressable>
      <Pressable
        style={[styles.chip, value === "top10" && styles.active]}
        onPress={() => onChange(value === "top10" ? null : "top10")}
      >
        <Text style={[styles.text, value === "top10" && styles.textActive]}>
          Top 10
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_8,
    paddingHorizontal: Padding.padding_16,
    paddingBottom: Padding.padding_8,
  },
  chip: {
    paddingHorizontal: Padding.padding_12,
    paddingVertical: Padding.padding_8,
    borderRadius: Border.br_20,
    backgroundColor: Color.colorGray200,
    borderWidth: 1,
    borderColor: Color.colorGray400,
  },
  active: {
    backgroundColor: Color.colorGray300,
    borderColor: Color.colorGold,
    borderWidth: 2,
  },
  text: {
    color: Color.colorGray500,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_12,
  },
  textActive: {
    color: Color.colorGold,
    fontFamily: FontFamily.interSemiBold,
  },
});
