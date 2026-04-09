import * as React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Frame from "../../assets/garage.svg";
import { Width, BoxShadow, Padding, Height } from "../../GlobalStyles";
import { useTheme } from "../store/theme/ThemeContext";
import { useNavigation } from "@react-navigation/native";
import { TabParamList } from "../types";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { ChartColumnIncreasing, Users, User } from "lucide-react-native";

type BottomNavigationNavigationProp = BottomTabNavigationProp<TabParamList>;

export type FrameComponentType = {
  activeIcon?: 0 | 1 | 2 | 3;
};

const BottomNavigation = ({ activeIcon = 0 }: FrameComponentType) => {
  const navigation = useNavigation<BottomNavigationNavigationProp>();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const dynamicStyles = React.useMemo(
    () => ({
      footer: {
        backgroundColor: colors.colorGray200,
      },
    }),
    [colors]
  );

  return (
    <View
      style={[
        styles.footer,
        dynamicStyles.footer,
        { paddingBottom: insets.bottom || Padding.padding_24 },
      ]}
    >
      <Pressable
        style={styles.frame}
        onPress={() => navigation.navigate("Race")}
      >
        <Frame
          style={[
            styles.icon,
            activeIcon === 0 ? styles.activeIcon : styles.inactiveIcon,
          ]}
          width={24}
          height={24}
        />
      </Pressable>
      <Pressable onPress={() => navigation.navigate("Teams")}>
        <Users
          style={[
            styles.frameIcon,
            activeIcon === 1 ? styles.activeIcon : styles.inactiveIcon,
          ]}
          size={24}
          color={colors.colorWhite}
        />
      </Pressable>
      <Pressable onPress={() => navigation.navigate("Stats")}>
        <ChartColumnIncreasing
          style={[
            styles.frameIcon,
            activeIcon === 2 ? styles.activeIcon : styles.inactiveIcon,
          ]}
          size={24}
          color={colors.colorWhite}
        />
      </Pressable>
      <Pressable onPress={() => navigation.navigate("Profile")}>
        <User
          style={[
            styles.frameIcon,
            activeIcon === 3 ? styles.activeIcon : styles.inactiveIcon,
          ]}
          size={24}
          color={colors.colorWhite}
        />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  footer: {
    width: "100%",
    height: 90,
    boxShadow: BoxShadow.shadow_drop1,
    elevation: 4,
    // backgroundColor set dynamically via useTheme
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 25,
    gap: 77,
    zIndex: 2,
  },
  frame: {
    width: Width.width_24,
    height: Height.height_24,
  },
  icon: {
    width: 24,
    height: 24,
  },
  frameIcon: {
    height: Height.height_20,
    width: Width.width_20,
  },
  activeIcon: {
    opacity: 1,
  },
  inactiveIcon: {
    opacity: 0.5,
  },
});

export default BottomNavigation;
