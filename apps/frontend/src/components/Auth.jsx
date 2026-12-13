import { createContext, useContext, useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const client = url && key ? createClient(url, key) : null;
const configMessage = "Укажите URL и публичный ключ проекта Supabase в файле .env и перезапустите Vite.";
const UserContext = createContext(null);
const AuthReadyContext = createContext(false);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Пока Supabase восстанавливает сессию, защищённые страницы не должны
  // успевать перенаправить на /login.
  const [ready, setReady] = useState(!client);
  useEffect(() => {
    if (!client) return undefined;
    let active = true;

    client.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setReady(true);
    });

    // INITIAL_SESSION восстанавливает пользователя после обновления страницы.
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return (
    <AuthReadyContext.Provider value={ready}>
      <UserContext.Provider value={user}>{children}</UserContext.Provider>
    </AuthReadyContext.Provider>
  );
}

export function useUser() {
  return useContext(UserContext);
}

export function useAuthReady() {
  return useContext(AuthReadyContext);
}

export async function writeOptions(method, values) {
  if (!client) throw new Error(configMessage);
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error("Войдите, чтобы изменить записи.");
  const { access_token, user } = data.session;
  return {
    method,
    headers: { Authorization: `Bearer ${access_token}` },
    body: method === "POST" ? JSON.stringify({ ...values, user_id: user.id }) : JSON.stringify(values),
  };
}

export function AccountMenu() {
  const user = useUser();
  const [error, setError] = useState("");
  async function logout() {
    try {
      const result = await client.auth.signOut();
      if (result.error) throw result.error;
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }
  return <div className="account-menu">
    {user ? <>
      <span title={user.email}>{user.email}</span>
      <button type="button" onClick={logout}>Выйти</button>
    </> : <>
      <NavLink to="/login">Войти</NavLink>
      <NavLink to="/register">Регистрация</NavLink>
    </>}
    {error && <span role="alert">{error}</span>}
  </div>;
}

function AuthForm({
  title,
  submitLabel,
  autoComplete,
  minLength,
  notice,
  onSubmit,
  footer,
}) {
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const credentials = {
      email: String(form.get("email") ?? "").trim(),
      password: String(form.get("password") ?? ""),
    };
    setBusy(true);
    setMessage("");
    try {
      const data = await onSubmit(credentials);
      if (data.session) navigate("/", { replace: true });
      else setMessage(notice);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="auth-page admin-card">
    <h2>{title}</h2>
    <form onSubmit={submit}>
      <label className="admin-field">Электронная почта
        <input type="email" name="email" autoComplete="email" required />
      </label>
      <label className="admin-field">Пароль
        <input
          type="password"
          name="password"
          autoComplete={autoComplete}
          minLength={minLength}
          required
        />
      </label>
      <button className="btn" disabled={busy || !client}>{submitLabel}</button>
    </form>
    {(!client || message) && <p role="status">{message || configMessage}</p>}
    {footer}
  </section>;
}

// Страница входа: /login
export function Login() {
  async function handleLogin(credentials) {
    if (!client) throw new Error(configMessage);
    const { data, error } = await client.auth.signInWithPassword(credentials);
    if (error) throw error;
    return data;
  }

  return <AuthForm
    title="Вход"
    submitLabel="Войти"
    autoComplete="current-password"
    notice="Не удалось войти."
    onSubmit={handleLogin}
    footer={<Link to="/register">Создать аккаунт</Link>}
  />;
}

// Страница регистрации: /register
export function Register() {
  async function handleRegister(credentials) {
    if (!client) throw new Error(configMessage);
    const { data, error } = await client.auth.signUp(credentials);
    if (error) throw error;
    return data;
  }

  return <AuthForm
    title="Регистрация"
    submitLabel="Зарегистрироваться"
    autoComplete="new-password"
    minLength={6}
    notice="Проверьте почту и подтвердите регистрацию, затем войдите."
    onSubmit={handleRegister}
    footer={<Link to="/login">Перейти ко входу</Link>}
  />;
}
