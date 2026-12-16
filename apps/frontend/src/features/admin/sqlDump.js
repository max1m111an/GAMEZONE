const API_BASE = import.meta.env.VITE_API_BASE || "/api";

export async function downloadDump(accessToken) {
  let response;

  try {
    response = await fetch(`${API_BASE}/admin/dump`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch (err) {
    throw new Error(`Нет связи с API (${API_BASE}). ${err.message}`);
  }

  if (!response.ok) {
    let data = null;
    try {
      data = await response.json();
    } catch {
      // pg_dump может вернуть plain text при ошибке; ниже есть fallback.
    }

    if (data?.error) throw new Error(data.error);
    throw new Error(`Не удалось сформировать дамп (HTTP ${response.status}).`);
  }

  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] || `gamezone-${new Date().toISOString().slice(0, 10)}.sql`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
