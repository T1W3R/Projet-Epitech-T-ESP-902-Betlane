import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { db, User } from "../../services/dbClient";

type AuthContextValue = {
  loading: boolean;
  user: User | null;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateSession: (nextUser: User, nextToken?: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_KEY = "f1mates_token";
const USER_KEY = "f1mates_user";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);

  // Restore session on app start
  useEffect(() => {
    (async () => {
      try {
        const [token, userJson] = await Promise.all([
          AsyncStorage.getItem(TOKEN_KEY),
          AsyncStorage.getItem(USER_KEY),
        ]);
        if (token && userJson) {
          const savedUser = JSON.parse(userJson) as User;
          db.setSession(savedUser, token);
          setUser(savedUser);
        }
      } catch {
        // Ignore errors
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const signUpWithEmail = useCallback(
    async (email: string, password: string) => {
      const result = await db.signUp(email, password);
      if (result.error) throw new Error(result.error);
      if (result.user && result.token) {
        await AsyncStorage.setItem(TOKEN_KEY, result.token);
        await AsyncStorage.setItem(USER_KEY, JSON.stringify(result.user));
        setUser(result.user);
      }
    },
    [],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const result = await db.signIn(email, password);
      if (result.error) throw new Error(result.error);
      if (result.user && result.token) {
        await AsyncStorage.setItem(TOKEN_KEY, result.token);
        await AsyncStorage.setItem(USER_KEY, JSON.stringify(result.user));
        setUser(result.user);
      }
    },
    [],
  );

  const signOut = useCallback(async () => {
    await db.signOut();
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    setUser(null);
  }, []);

  const updateSession = useCallback(
    async (nextUser: User, nextToken?: string) => {
      const token = nextToken ?? db.getToken();
      if (!token) {
        throw new Error("Missing session token");
      }
      await AsyncStorage.setItem(TOKEN_KEY, token);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(nextUser));
      db.setSession(nextUser, token);
      setUser(nextUser);
    },
    [],
  );

  const value = useMemo(
    () => ({
      loading,
      user,
      signUpWithEmail,
      signInWithEmail,
      signOut,
      updateSession,
    }),
    [loading, user, signUpWithEmail, signInWithEmail, signOut, updateSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("AuthProvider missing");
  return ctx;
}
