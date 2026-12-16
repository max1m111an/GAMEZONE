import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import HeaderMenu from "../../components/HeaderMenu.jsx";
import { authClient } from "./authClient.js";
import { useAuth } from "./AuthProvider.jsx";

export default function AccountMenu() {
  const { user, ready } = useAuth();
  const { pathname } = useLocation();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function logout() {
    setError("");
    setBusy(true);
    try {
      const { error: signOutError } = await authClient.auth.signOut();
      if (signOutError) throw signOutError;
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return null;

  return (
    <HeaderMenu key={user?.id ?? "guest"} className={user ? "account-menu account-menu--signed-in" : "account-menu"} activeItem={pathname} aria-label="Аккаунт">
      {user ? (
        <>
          <NavLink to="/profile">Личный кабинет</NavLink>
          <button type="button" onClick={logout} disabled={busy}>Выйти</button>
        </>
      ) : (
        <>
          <NavLink to="/login">Войти</NavLink>
          <NavLink to="/register">Регистрация</NavLink>
        </>
      )}
      {error && <span role="alert">{error}</span>}
    </HeaderMenu>
  );
}
