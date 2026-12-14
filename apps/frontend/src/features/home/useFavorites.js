import { useCallback } from "react";
import useLocalStorage from "../../hooks/useLocalStorage.js";

export default function useFavorites(notify) {
  const [items, setItems] = useLocalStorage("gamezone-favorites", []);

  const remove = useCallback((title) => {
    setItems((previous) => previous.filter((item) => item !== title));
  }, [setItems]);

  const toggle = useCallback((title) => {
    if (items.includes(title)) {
      remove(title);
      notify(`«${title}» убрано из избранного`);
    } else {
      setItems((previous) => previous.includes(title) ? previous : [...previous, title]);
      notify(`«${title}» добавлено в избранное`, "fav");
    }
  }, [items, notify, remove, setItems]);

  const clear = useCallback(() => {
    setItems([]);
    notify("Избранное очищено");
  }, [notify, setItems]);

  return { items, remove, toggle, clear };
}
