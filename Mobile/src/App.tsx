import * as React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useFonts } from "expo-font";
import LoadingScreen from "./screens/LoadingScreen";
import { Provider } from "react-redux";
import { store } from "./store";
import TeamsScreen from "./screens/TeamsScreen";
import RaceScreen from "./screens/RaceScreen";
import TeamDetailScreen from "./screens/TeamDetailScreen";
import CreateTeamScreen from "./screens/CreateTeamScreen";
import LeaderboardScreen from "./screens/LeaderboardScreen";
import QRScannerScreen from "./screens/QRScannerScreen";
import JoinTeamScreen from "./screens/JoinTeamScreen";
import StatsScreen from "./screens/StatsScreen";
import ProfileScreen from "./screens/ProfileScreen";
import { TabParamList, RootStackParamList } from "./types";
import { View, StatusBar, StyleSheet, ActivityIndicator } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "./store/auth/AuthContext";
import { ThemeProvider, useTheme } from "./store/theme/ThemeContext";
import LoginScreen from "./screens/LoginScreen";
import SignupScreen from "./screens/SignupScreen";

function ThemedStatusBar() {
  const { isDark } = useTheme();
  return (
    <StatusBar
      barStyle={isDark ? "light-content" : "dark-content"}
      backgroundColor="transparent"
      translucent
    />
  );
}

const Tab = createBottomTabNavigator<TabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

const loadingStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0b0c12",
    justifyContent: "center",
    alignItems: "center",
  },
});

const App = () => {
  const [isLoading, setIsLoading] = React.useState(true);
  const [fontsLoaded, error] = useFonts({
    "Inter-Light": require("../assets/fonts/Inter-Light.ttf"),
    "Inter-Regular": require("../assets/fonts/Inter-Regular.ttf"),
    "Inter-SemiBold": require("../assets/fonts/Inter-SemiBold.ttf"),
    "Inter-Bold": require("../assets/fonts/Inter-Bold.ttf"),
    "Driver-Bold": require("../assets/fonts/Driver-Bold.ttf"),
    "Ntf-Grant": require("../assets/fonts/Ntf-Grant.otf"),
    "Ntf-Grand-Bold": require("../assets/fonts/Ntf-Grand-Bold.otf"),
  });

  React.useEffect(() => {
    if (error) {
      setIsLoading(false);
    }
  }, [error]);

  if (!fontsLoaded && !error) {
    return (
      <View style={loadingStyles.container}>
        <ActivityIndicator size="large" color="#ffd000" />
      </View>
    );
  }

  if (isLoading) {
    return (
      <Provider store={store}>
        <LoadingScreen onLoaded={() => setIsLoading(false)} />
      </Provider>
    );
  }

  const MainTabs = () => {
    return (
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarStyle: { display: "none" },
        }}
      >
        <Tab.Screen name="Race" component={RaceScreen} />
        <Tab.Screen name="Teams" component={TeamsScreen} />
        <Tab.Screen name="Stats" component={StatsScreen} />
        <Tab.Screen name="Profile" component={ProfileScreen} />
      </Tab.Navigator>
    );
  };

  function AuthedApp() {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen name="TeamDetail" component={TeamDetailScreen} />
        <Stack.Screen name="Leaderboard" component={LeaderboardScreen} />
        <Stack.Screen name="CreateTeam" component={CreateTeamScreen} />
        <Stack.Screen name="QRScanner" component={QRScannerScreen} />
        <Stack.Screen name="JoinTeam" component={JoinTeamScreen} />
      </Stack.Navigator>
    );
  }

  function UnauthedApp() {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Signup" component={SignupScreen} />
      </Stack.Navigator>
    );
  }

  function RootNavigator() {
    const { user, loading: authLoading } = useAuth();
    if (authLoading)
      return (
        <View style={loadingStyles.container}>
          <ActivityIndicator size="large" color="#ffd000" />
        </View>
      );
    return user ? <AuthedApp /> : <UnauthedApp />;
  }

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <ThemeProvider>
        <AuthProvider>
        <ThemedStatusBar />
          <NavigationContainer
            linking={{
              prefixes: ["betlane://"],
              config: {
                screens: {
                  JoinTeam: "join/team/:teamId",
                },
              },
            }}
          >
            <RootNavigator />
          </NavigationContainer>
        </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </Provider>
  );
};
export default App;
