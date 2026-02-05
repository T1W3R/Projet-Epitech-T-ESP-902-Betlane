import * as React from "react";
import { StyleSheet, View, Text, Pressable } from "react-native";
import {
  Color,
  FontFamily,
  FontSize,
  Width,
  Padding,
  Border,
} from "../../GlobalStyles";

export type TeamTabsProps = {
  activeTab: "ranking" | "conversation";
  onTabChange: (tab: "ranking" | "conversation") => void;
};

const TeamTabs: React.FC<TeamTabsProps> = ({ activeTab, onTabChange }) => {
  return (
    <View style={styles.tabsContainer}>
      <Pressable
        style={[styles.tab, activeTab === "ranking" && styles.activeTab]}
        onPress={() => onTabChange("ranking")}
      >
        <Text
          style={[
            styles.tabText,
            activeTab === "ranking" && styles.activeTabText,
          ]}
        >
          Classement
        </Text>
      </Pressable>
      <Pressable
        style={[styles.tab, activeTab === "conversation" && styles.activeTab]}
        onPress={() => onTabChange("conversation")}
      >
        <Text
          style={[
            styles.tabText,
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
    width: Width.width_393,
    backgroundColor: Color.colorGray300,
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
  activeTab: {
    backgroundColor: Color.colorGray400,
  },
  tabText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
    fontWeight: "400",
  },
  activeTabText: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interSemiBold,
    fontWeight: "600",
  },
});

export default TeamTabs;
