import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.SUPABASE_URL?.trim();
const key = import.meta.env.SUPABASE_KEY?.trim();

function isProjectUrl(value) {
  try {
    const project = new URL(value);
    return ["https:", "http:"].includes(project.protocol)
      && !project.hostname.startsWith(".")
      && !project.hostname.includes("..")
      && !project.username && !project.password;
  } catch {
    return false;
  }
}

const configured = isProjectUrl(url) && key && key !== "sb_publishable_";
export const authClient = configured ? createClient(url, key) : null;
export const authConfigMessage = "Вход и регистрация недоступны. Проверьте SUPABASE_URL и SUPABASE_KEY в .env, затем пересоберите фронтенд или перезапустите Vite.";

export async function getAccessToken(userId) {
  if (!authClient) throw new Error(authConfigMessage);
  const { data, error } = await authClient.auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error("Войдите, чтобы изменить записи.");
  if (userId && data.session.user.id !== userId) throw new Error("Сменился аккаунт. Обновите страницу.");
  return data.session.access_token;
}

export async function updateAccount(attributes) {
  if (!authClient) throw new Error(authConfigMessage);
  const { data, error } = await authClient.auth.updateUser(attributes);
  if (error) throw error;
  return data.user;
}
