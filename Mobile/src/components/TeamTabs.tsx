import * as React from "react";
import { StyleSheet, View, Text, Pressable } from "react-native";
import {
  FontFamily,
  FontSize,
  Padding,
  Border,
} from "../../GlobalStyles";
import { useTheme } from "../store/theme/ThemeContext";

export type TeamTabsProps = {
  activeTab: "ranking" | "conversation";
  onTabChange: (tab: "ranking" | "conversation") => void;
};

const TeamTabs: React.FC<TeamTabsProps> = ({ activeTab, onTabChange }) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.tabsContainer, { backgroundColor: colors.colorGray300 }]}>
      <Pressable
        style={[styles.tab, activeTab === "ranking" && { backgroundColor: colors.colorGray400 }]}
        onPress={() => onTabChange("ranking")}
      >
        <Text
          style={[
            styles.tabText,
            { color: activeTab === "ranking" ? colors.colorWhite : colors.colorGray500 },
            activeTab === "ranking" && styles.activeTabText,
          ]}
        >
          Paris
        </Text>
      </Pressable>
      <Pressable
        style={[styles.tab, activeTab === "conversation" && { backgroundColor: colors.colorGray400 }]}
        onPress={() => onTabChange("conversation")}
      >
        <Text
          style={[
            styles.tabText,
            { color: activeTab === "conversation" ? colors.colorWhite : colors.colorGray500 },
            activeTab === "conversation" && styles.activeTabText,
          ]}
        >
          Conversation
        </Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  tabsContainer: {
    flexDirection: "row",
    width: "100%",
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_8,
    gap: Padding.padding_8,
    position: "relative",
    zIndex: 999,
  },
  tab: {
    flex: 1,
    paddingVertical: Padding.padding_8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Border.br_6,
  },
  tabText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    fontWeight: "400",
  },
  activeTabText: {
    fontFamily: FontFamily.interSemiBold,
    fontWeight: "600",
  },
});

export default TeamTabs;
