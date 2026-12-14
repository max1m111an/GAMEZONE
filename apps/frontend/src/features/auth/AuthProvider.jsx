import { createContext, useContext, useEffect, useState } from "react";
import { authClient } from "./authClient.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState({ user: null, ready: !authClient });

  useEffect(() => {
    if (!authClient) return;

    const { data } = authClient.auth.onAuthStateChange((_event, session) => {
      setAuth({ user: session?.user ?? null, ready: true });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
