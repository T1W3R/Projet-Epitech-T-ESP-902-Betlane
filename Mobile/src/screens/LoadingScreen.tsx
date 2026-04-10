import * as React from "react";
import { StyleSheet, View, Animated } from "react-native";
import Spinner from "../components/Spinner";
import { Color } from "../../GlobalStyles";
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
          <Spinner size={80} color="#ffd000" />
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
    alignItems: "center",
    justifyContent: "center",
  },
  helmetContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
});

export default LoadingScreen;
