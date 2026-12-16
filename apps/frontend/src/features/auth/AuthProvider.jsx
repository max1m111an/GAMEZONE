import { createContext, useContext, useEffect, useState } from "react";
import { authClient } from "./authClient.js";
import { accountApi } from "../../shared/api/request.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState({ user: null, ready: !authClient });

  useEffect(() => {
    if (!authClient) return;

    const { data } = authClient.auth.onAuthStateChange(async (_event, session) => {
      const user = session?.user ?? null;
      if (!user) {
        setAuth({ user: null, ready: true });
        return;
      }

      let isSuperuser = false;
      try {
        const profile = await accountApi(user.id, "/profile");
        isSuperuser = Boolean(profile?.is_superuser);
      } catch {
        // ??????? ????? ???? ??????????; ????? ????????????????? ????????? backend.
      }

      setAuth({ user: { ...user, isSuperuser }, ready: true });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
