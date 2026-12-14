import { Navigate, Outlet, useLocation, useOutletContext } from "react-router-dom";
import { useAuth } from "./AuthProvider.jsx";

export default function RequireAuth() {
  const { user, ready } = useAuth();
  const context = useOutletContext();
  const { pathname, search, hash } = useLocation();

  if (!ready) {
    return <main className="auth-page panel" role="status">Восстанавливаем сессию…</main>;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ returnTo: pathname + search + hash }} />;
  }
  return <Outlet key={user.id} context={context} />;
}
