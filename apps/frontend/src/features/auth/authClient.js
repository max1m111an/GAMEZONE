import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.SUPABASE_URL;
const key = import.meta.env.SUPABASE_KEY;

export const authClient = url && key ? createClient(url, key) : null;
export const authConfigMessage = "Укажите URL и публичный ключ проекта Supabase в файле .env и перезапустите Vite.";

export async function getAccessToken() {
  if (!authClient) throw new Error(authConfigMessage);
  const { data, error } = await authClient.auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error("Войдите, чтобы изменить записи.");
  return data.session.access_token;
}

export async function updateAccount(attributes) {
  if (!authClient) throw new Error(authConfigMessage);
  const { data, error } = await authClient.auth.updateUser(attributes);
  if (error) throw error;
  return data.user;
}
