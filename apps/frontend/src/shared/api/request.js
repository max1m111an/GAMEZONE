const API_BASE = import.meta.env.VITE_API_BASE || "/api";

export async function api(path, options = {}) {
  const { headers, ...rest } = options;
  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...rest,
      headers: { "Content-Type": "application/json", ...headers },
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
    // сервер может вернуть пустое тело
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
