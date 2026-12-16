import { getAccessToken } from "../../features/auth/authClient.js";

const API_BASE = import.meta.env.VITE_API_BASE || "/api";

export function uploadUrl(path) {
  if (typeof path !== "string" || !path.trim()) return null;

  // Старые записи могут содержать путь на диске вместо URL загруженного файла.
  const normalized = path.trim().replaceAll("\\", "/");
  const upload = normalized.match(/(?:^|\/)uploads\/(avatars|games)\/([a-f0-9]{32}\.webp)$/i);
  try {
    const base = new URL(API_BASE, window.location.origin);
    const url = new URL(upload ? `/uploads/${upload[1]}/${upload[2]}` : normalized, base);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export async function accountApi(userId, path, { method = "GET", body, signal } = {}) {
  const token = await getAccessToken(userId);
  return api(path, {
    method, signal,
    headers: { Authorization: `Bearer ${token}` },
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
}

export async function api(path, options = {}) {
  const { headers, ...rest } = options;
  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...rest,
      headers: rest.body instanceof FormData ? headers : { "Content-Type": "application/json", ...headers },
    });
  } catch (err) {
    if (rest.signal?.aborted) throw err;
    throw new Error(
      `Нет связи с API (${API_BASE}). Запустите бэкенд ("make back-up" или uvicorn на порту 8080). ${err.message}`
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    if (response.ok && response.status !== 204) throw new Error("Сервер вернул некорректный ответ.");
  }

  if (!response.ok) {
    if (data?.error) throw new Error(data.error);
    if (response.status >= 500) {
      throw new Error(
        `API недоступен (HTTP ${response.status}). Бэкенд должен слушать порт 8080.`
      );
    }
    throw new Error(`Ошибка запроса: ${response.status}`);
  }
  return data;
}
