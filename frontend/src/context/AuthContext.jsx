import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../api";

const AuthContext = createContext(null);

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("hms_user"));
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [ready, setReady] = useState(false);

  const clearSession = useCallback(() => {
    localStorage.removeItem("hms_token");
    localStorage.removeItem("hms_user");
    setUser(null);
  }, []);

  const saveSession = useCallback((token, nextUser) => {
    localStorage.setItem("hms_token", token);
    localStorage.setItem("hms_user", JSON.stringify(nextUser));
    setUser(nextUser);
  }, []);

  // Validate any stored session once on startup
  useEffect(() => {
    let cancelled = false;

    async function validate() {
      if (!localStorage.getItem("hms_token")) {
        if (!cancelled) {
          setUser(null);
          setReady(true);
        }
        return;
      }

      try {
        const { data } = await api.get("/auth/profile");
        if (cancelled) return;

        const fresh = { ...(readStoredUser() || {}), ...data.user };
        localStorage.setItem("hms_user", JSON.stringify(fresh));
        setUser(fresh);
      } catch (error) {
        // Only drop the session when the token is actually rejected.
        if (!cancelled && error.response?.status === 401) clearSession();
      } finally {
        if (!cancelled) setReady(true);
      }
    }

    validate();
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  // Token expired mid-session
  useEffect(() => {
    window.addEventListener("hms:unauthorized", clearSession);
    return () => window.removeEventListener("hms:unauthorized", clearSession);
  }, [clearSession]);

  const login = useCallback(
    async (email, password, expectedRole) => {
      const { data } = await api.post("/auth/login", { email, password });

      if (expectedRole && data.user.role !== expectedRole) {
        throw new Error(
          `This account belongs to the ${data.user.role} portal. Please select the correct portal.`
        );
      }

      saveSession(data.token, data.user);
      return data.user;
    },
    [saveSession]
  );

  const register = useCallback(
    async (payload) => {
      const { data } = await api.post("/auth/register", payload);
      saveSession(data.token, data.user);
      return data.user;
    },
    [saveSession]
  );

  const value = useMemo(
    () => ({ user, ready, login, register, logout: clearSession }),
    [user, ready, login, register, clearSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
