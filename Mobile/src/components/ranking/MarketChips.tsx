import * as React from "react";
import { View, Pressable, Text, StyleSheet } from "react-native";
import {
  FontFamily,
  FontSize,
  Padding,
  Border,
} from "../../../GlobalStyles";
import { useTheme } from "../../store/theme/ThemeContext";

export type MarketType = "winner" | "podium" | "top10" | null;

export function MarketChips({
  value = "winner",
  onChange,
}: {
  value: MarketType;
  onChange: (v: MarketType) => void;
}) {
  const { colors } = useTheme();
  const dynamicStyles = React.useMemo(() => StyleSheet.create({
    chip: {
      paddingHorizontal: Padding.padding_12,
      paddingVertical: Padding.padding_8,
      borderRadius: Border.br_20,
      backgroundColor: colors.colorGray200,
      borderWidth: 1,
      borderColor: colors.colorGray400,
    },
    active: {
      backgroundColor: colors.colorGray300,
      borderColor: colors.colorGold,
      borderWidth: 2,
    },
    text: {
      color: colors.colorGray500,
      fontFamily: FontFamily.interRegular,
      fontSize: FontSize.fs_12,
    },
    textActive: {
      color: colors.colorGold,
      fontFamily: FontFamily.interSemiBold,
    },
  }), [colors]);

  return (
    <View style={styles.row}>
      <Pressable
        style={[dynamicStyles.chip, value === "winner" && dynamicStyles.active]}
        onPress={() => onChange(value === "winner" ? null : "winner")}
      >
        <Text style={[dynamicStyles.text, value === "winner" && dynamicStyles.textActive]}>
          Vainqueur
        </Text>
      </Pressable>
      <Pressable
        style={[dynamicStyles.chip, value === "podium" && dynamicStyles.active]}
        onPress={() => onChange(value === "podium" ? null : "podium")}
      >
        <Text style={[dynamicStyles.text, value === "podium" && dynamicStyles.textActive]}>
          Podium
        </Text>
      </Pressable>
      <Pressable
        style={[dynamicStyles.chip, value === "top10" && dynamicStyles.active]}
        onPress={() => onChange(value === "top10" ? null : "top10")}
      >
        <Text style={[dynamicStyles.text, value === "top10" && dynamicStyles.textActive]}>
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
});
