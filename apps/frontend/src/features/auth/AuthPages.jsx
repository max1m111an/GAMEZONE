import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { authClient, authConfigMessage } from "./authClient.js";

function AuthForm({
  title,
  submitLabel,
  autoComplete,
  minLength,
  notice,
  onSubmit,
  footerTo,
  footerLabel,
}) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const credentials = {
      email: String(form.get("email") ?? "").trim(),
      password: String(form.get("password") ?? ""),
    };
    setBusy(true);
    setMessage("");
    try {
      const data = await onSubmit(credentials);
      if (data.session) navigate(state?.returnTo ?? "/", { replace: true });
      else setMessage(notice);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page panel">
    <h2>{title}</h2>
    <form onSubmit={submit}>
      <label className="form-field">Электронная почта
        <input type="email" name="email" autoComplete="email" required />
      </label>
      <label className="form-field">Пароль
        <input
          type="password"
          name="password"
          autoComplete={autoComplete}
          minLength={minLength}
          required
        />
      </label>
      <button className="btn" disabled={busy || !authClient}>{submitLabel}</button>
    </form>
    {(!authClient || message) && <p role="status">{message || authConfigMessage}</p>}
    <Link to={footerTo} state={state}>{footerLabel}</Link>
  </main>;
}

// Страница входа: /login
export function Login() {
  async function handleLogin(credentials) {
    if (!authClient) throw new Error(authConfigMessage);
    const { data, error } = await authClient.auth.signInWithPassword(credentials);
    if (error) throw error;
    return data;
  }

  return <AuthForm
    title="Вход"
    submitLabel="Войти"
    autoComplete="current-password"
    notice="Не удалось войти."
    onSubmit={handleLogin}
    footerTo="/register"
    footerLabel="Создать аккаунт"
  />;
}

// Страница регистрации: /register
export function Register() {
  async function handleRegister(credentials) {
    if (!authClient) throw new Error(authConfigMessage);
    const { data, error } = await authClient.auth.signUp(credentials);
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
    footerTo="/login"
    footerLabel="Перейти ко входу"
  />;
}
