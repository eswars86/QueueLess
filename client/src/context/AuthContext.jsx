import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as authService from "../services/authService.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("loading");

  const verifySession = useCallback(async () => {
    const token = authService.getSavedToken();
    if (!token) {
      setUser(null);
      setStatus("anonymous");
      return;
    }

    setStatus("loading");
    try {
      const currentUser = await authService.getCurrentUser(token);
      setUser(currentUser);
      setStatus("authenticated");
    } catch (error) {
      if (error.status === 401) {
        authService.clearSavedToken();
        setUser(null);
        setStatus("anonymous");
        return;
      }
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    window.localStorage.removeItem("queueless_demo_queue");
    window.localStorage.removeItem("queueless_demo_admin");
    verifySession();
  }, [verifySession]);

  const signIn = useCallback(async (credentials) => {
    const currentUser = await authService.login(credentials);
    setUser(currentUser);
    setStatus("authenticated");
    return currentUser;
  }, []);

  const signOut = useCallback(() => {
    authService.clearSavedToken();
    setUser(null);
    setStatus("anonymous");
  }, []);

  const value = useMemo(() => ({
    user,
    status,
    signIn,
    signOut,
    retryAuthentication: verifySession,
  }), [user, status, signIn, signOut, verifySession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return context;
}
