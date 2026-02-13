import * as React from "react";
import { StyleSheet, Animated, View } from "react-native";
import { Image } from "expo-image";
import { useHeaderHeight } from "../utils/responsive";

type Props = {
  refreshing: boolean;
};

/**
 * Loader personnalisé pour le pull-to-refresh.
 * Affiche loader.png sous le Header.
 */
const CustomRefreshLoader: React.FC<Props> = ({ refreshing }) => {
  const headerHeight = useHeaderHeight();
  const rotateAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (refreshing) {
      rotateAnim.setValue(0);
      Animated.loop(
        Animated.timing(rotateAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        }),
      ).start();
    }
  }, [refreshing, rotateAnim]);

  const rotate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  if (!refreshing) return null;

  return (
    <View style={[styles.overlay, { top: headerHeight }]} pointerEvents="none">
      <Animated.View style={[styles.loader, { transform: [{ rotate }] }]}>
        <Image
          source={require("../../assets/loader.png")}
          style={styles.image}
          contentFit="contain"
        />
      </Animated.View>
    </View>
  );
};

const LOADER_SIZE = 30;

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 70,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 999,
  },
  loader: {
    width: LOADER_SIZE,
    height: LOADER_SIZE,
    justifyContent: "center",
    alignItems: "center",
  },
  image: {
    width: LOADER_SIZE,
    height: LOADER_SIZE,
  },
});

export default CustomRefreshLoader;
