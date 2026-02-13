import * as React from "react";
import { StyleSheet, Text, View, Animated } from "react-native";
import { Image } from "expo-image";
import Spinner from "../components/Spinner";
import { Color, Padding, FontFamily, FontSize } from "../../GlobalStyles";
import { useAppDispatch } from "../store";
import { setError, setLastUpdated, setLoading, setLastData } from "../features/race/raceCacheSlice";
import { f1Api } from "../services/f1Api";
import { loadLastLiveData } from "../utils/persistence";

type Props = { onLoaded?: () => void };

const LoadingScreen = ({ onLoaded }: Props) => {
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const scaleAnim = React.useRef(new Animated.Value(0.8)).current;
  const dispatch = useAppDispatch();

  React.useEffect(() => {
    // Start fade and scale animations
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 10,
        friction: 3,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, scaleAnim]);

  React.useEffect(() => {
    let unsub: any;
    const run = async () => {
      dispatch(setLoading(true));
      const saved = await loadLastLiveData();
      if (saved) {
        dispatch(setLastData(saved));
        dispatch(setLastUpdated(Date.now()));
      }
      const r = dispatch(
        f1Api.endpoints.getLiveRaceData.initiate(undefined, {
          forceRefetch: false,
          subscriptionOptions: { pollingInterval: 0 },
        })
      );
      onLoaded && onLoaded();
      unsub = (r as any).unsubscribe;
    };
    run();
    return () => unsub?.();
  }, [dispatch, onLoaded]);

  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <Image
          style={styles.f1Logo}
          contentFit="cover"
          source={require("../../assets/image-15.png")}
        />
        <View style={styles.titleContainer}>
          <Text style={styles.subtitle}>Mates</Text>
        </View>
      </View>
      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <View style={styles.helmetContainer}>
          <Spinner size={80} />
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Color.colorGray300,
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    paddingHorizontal: 60,
    marginTop: 60,
    flexWrap: "wrap",
  },
  logoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
  },
  f1Logo: {
    height: 44,
    width: 139,
  },
  titleContainer: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  title: {
    fontSize: 32,
    fontFamily: FontFamily.undefined,
    fontWeight: "700",
    color: Color.colorWhite,
  },
  subtitle: {
    fontSize: 28,
    fontFamily: FontFamily.undefined,
    color: Color.colorWhite,
  },
  helmetContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  helmetIcon: {
    width: 60,
    height: 55,
  },
  loaderIcon: {
    width: 120,
    height: 120,
  },
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 150,
  },
  loadingText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
    opacity: 0.8,
    textAlign: "center",
  },
});

export default LoadingScreen;
