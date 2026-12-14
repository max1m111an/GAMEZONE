import { useCallback, useEffect, useRef, useState } from "react";

const KONAMI = [
  "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
  "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "KeyB", "KeyA",
];

export default function usePartyMode(notify) {
  const enabled = useRef(false);
  const [burst, setBurst] = useState(0);

  const toggle = useCallback(() => {
    setBurst((previous) => previous + 1);
    enabled.current = !enabled.current;
    document.body.classList.toggle("party-mode", enabled.current);
    notify(enabled.current ? "🎉 Секретный режим вечеринки!" : "Режим вечеринки выключен");
  }, [notify]);

  useEffect(() => {
    let history = [];
    function handleKey(event) {
      if (event.repeat || event.target?.matches?.("input, textarea, select, [contenteditable]")) return;
      history = [...history, event.code].slice(-KONAMI.length);
      if (history.join() === KONAMI.join()) {
        history = [];
        toggle();
      }
    }

    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.body.classList.remove("party-mode");
    };
  }, [toggle]);

  useEffect(() => {
    if (!burst) return;
    const timeoutId = setTimeout(() => setBurst(0), 4000);
    return () => clearTimeout(timeoutId);
  }, [burst]);

  return { burst, toggle };
}
