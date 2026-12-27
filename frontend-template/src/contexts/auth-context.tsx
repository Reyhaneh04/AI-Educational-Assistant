import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  ApiError,
  getAuthToken,
  getCurrentUser,
  login,
  logout as clearApiSession,
  register,
  type AuthUser,
  type LoginRequest,
  type RegisterRequest,
} from "@/lib/api";

type AuthStatus =
  | "checking"
  | "authenticated"
  | "unauthenticated"
  | "error";

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  isAuthenticated: boolean;
  isAdmin: boolean;
  refreshUser: () => Promise<AuthUser | null>;
  signIn: (data: LoginRequest) => Promise<AuthUser>;
  signUp: (data: RegisterRequest) => Promise<AuthUser>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("checking");

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    if (!getAuthToken()) {
      setUser(null);
      setStatus("unauthenticated");
      return null;
    }

    setStatus("checking");

    try {
      const currentUser = await getCurrentUser();
      setUser(currentUser);
      setStatus("authenticated");
      return currentUser;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearApiSession();
        setUser(null);
        setStatus("unauthenticated");
        return null;
      }

      setStatus("error");
      return null;
    }
  }, []);

  const signIn = useCallback(async (data: LoginRequest) => {
    const result = await login(data);

    setUser(result.user);
    setStatus("authenticated");

    return result.user;
  }, []);

  const signUp = useCallback(async (data: RegisterRequest) => {
    const result = await register(data);

    setUser(result.user);
    setStatus("authenticated");

    return result.user;
  }, []);

  const signOut = useCallback(() => {
    clearApiSession();
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isAuthenticated: status === "authenticated" && user !== null,
      isAdmin: status === "authenticated" && user?.role === "admin",
      refreshUser,
      signIn,
      signUp,
      signOut,
    }),
    [user, status, refreshUser, signIn, signUp, signOut],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}