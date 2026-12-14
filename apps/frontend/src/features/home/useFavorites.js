import { useEffect, useRef, useState } from "react";
import useLocalStorage from "../../hooks/useLocalStorage.js";
import { accountApi, api } from "../../shared/api/request.js";
import { useAuth } from "../auth/AuthProvider.jsx";

function localEntry(value) {
  if (typeof value === "string") return { key: "title:" + value, title: value };
  if (typeof value?.service === "string") {
    return { key: "title:" + value.service, title: value.service, service: true };
  }
  if (Number.isInteger(value?.id) && typeof value.title === "string") {
    return { key: "game:" + value.id, id: value.id, title: value.title };
  }
  return null;
}

function readEntries(values) {
  return Array.isArray(values) ? values.map(localEntry).filter(Boolean) : [];
}

export default function useFavorites(notify) {
  const { user, ready } = useAuth();
  const userId = user?.id;
  const [stored, setStored] = useLocalStorage("gamezone-favorites", []);
  const local = readEntries(stored);
  const [remote, setRemote] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const session = useRef(null);
  const current = remote?.userId === userId ? remote : null;
  const games = current?.games ?? [];
  const busy = !ready || saving || Boolean(userId && !current);

  function forgetLocal(key) {
    setStored((values) => values.filter((value) => localEntry(value)?.key !== key));
  }

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    session.current = controller;
    setSaving(false);
    setRemote(null);

    async function load() {
      const byId = new Map();
      try {
        const rows = await accountApi(userId, "/favorites", { signal });
        for (const row of rows) byId.set(row.game_id, row.game);

        // Старый список содержит и услуги. Переносим только найденные в каталоге игры.
        const pending = local.filter((entry) => !entry.service);
        if (pending.length) {
          const catalog = await api("/games", { signal });
          for (const entry of pending) {
            const game = catalog.find((item) => entry.id ? item.id === entry.id : item.title === entry.title);
            if (!game) continue;
            if (!byId.has(game.id)) {
              await accountApi(userId, "/favorites", { method: "POST", body: { game_id: game.id }, signal });
              byId.set(game.id, game);
            }
            if (!signal.aborted) forgetLocal(entry.key);
          }
        }
        if (!signal.aborted) setRemote({ userId, games: [...byId.values()] });
      } catch (error) {
        if (!signal.aborted) setRemote({ userId, games: [...byId.values()], error: error.message });
      }
    }

    // Снимок гостевого списка нужен только при входе и явном повторе.
    if (userId) load();
    return () => controller.abort();
  }, [userId, attempt]);

  const items = [
    ...games.map((game) => ({ ...game, key: "game:" + game.id })),
    ...local.filter((entry) => !userId || !entry.id),
  ];

  function hasGame(game) {
    return items.some((item) => item.id === game.id ||
      (!userId && !item.id && !item.service && item.title === game.title));
  }

  async function changeGames(remove, add) {
    const { signal } = session.current;
    setSaving(true);
    try {
      for (const game of remove) {
        await accountApi(userId, "/favorites/" + game.id, { method: "DELETE", signal });
        if (signal.aborted) return;
        setRemote((prev) => ({ ...prev, games: prev.games.filter((item) => item.id !== game.id) }));
      }
      if (add) {
        const row = await accountApi(userId, "/favorites", { method: "POST", body: { game_id: add.id }, signal });
        if (signal.aborted) return;
        setRemote((prev) => ({ ...prev, games: [...prev.games, row.game] }));
      }
      return true;
    } catch (error) {
      if (!signal.aborted) notify(error.message, "error");
    } finally {
      if (!signal.aborted) setSaving(false);
    }
  }

  function toggleService(title) {
    const key = "title:" + title;
    const exists = local.some((item) => item.key === key);
    if (exists) forgetLocal(key);
    else setStored((values) => [...(Array.isArray(values) ? values : []), { service: title }]);
    notify(exists ? `«${title}» убрано из избранного` : `«${title}» добавлено в избранное`, exists ? "info" : "fav");
  }

  async function toggleGame(game) {
    if (busy) return;
    const exists = hasGame(game);
    if (userId) {
      const changed = await changeGames(exists ? [game] : [], exists ? null : game);
      if (!changed) return;
    } else if (exists) {
      const entry = local.find((item) => item.id === game.id ||
        (!item.id && !item.service && item.title === game.title));
      forgetLocal(entry.key);
    } else {
      setStored((values) => [...(Array.isArray(values) ? values : []), { id: game.id, title: game.title }]);
    }
    notify(exists ? `«${game.title}» убрано из избранного` : `«${game.title}» добавлено в избранное`, exists ? "info" : "fav");
  }

  function remove(entry) {
    if (entry.id && userId) return changeGames([entry]);
    forgetLocal(entry.key);
  }

  async function clear() {
    if (userId && !(await changeGames(games))) return;
    setStored([]);
    notify("Избранное очищено");
  }

  return {
    items, games, busy, hasGame, toggleGame, toggleService, remove, clear,
    localTitles: local.filter((item) => !item.id).map((item) => item.title),
    error: current?.error,
    retry: () => setAttempt((value) => value + 1),
  };
}
