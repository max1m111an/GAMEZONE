import { Navigate, Route, Routes, useNavigate, useOutletContext } from "react-router-dom";
import AppLayout from "./app/AppLayout.jsx";
import NotFoundPage from "./app/NotFoundPage.jsx";
import AboutPage from "./components/AboutPage.jsx";
import AdminPage from "./features/admin/AdminPage.jsx";
import { Login, Register } from "./features/auth/AuthPages.jsx";
import { AuthProvider } from "./features/auth/AuthProvider.jsx";
import RequireAuth from "./features/auth/RequireAuth.jsx";
import HomePage from "./features/home/HomePage.jsx";
import ProfilePage from "./features/profile/ProfilePage.jsx";
import "./App.css";
import "./shared/forms.css";
import "./features/admin/admin.css";
import "./features/auth/auth.css";
import "./features/profile/profile.css";

function AboutRoute() {
  const navigate = useNavigate();
  const { openRules } = useOutletContext();
  return <AboutPage onBack={() => navigate("/")} onOpenModal={openRules} />;
}

export function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="about" element={<AboutRoute />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route element={<RequireAuth />}>
            <Route path="admin" element={<AdminPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
          <Route path="games" element={<Navigate to="/admin" replace />} />
          <Route path="services" element={<Navigate to="/admin" replace />} />
          <Route path="game-services" element={<Navigate to="/admin" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}

export default App;
