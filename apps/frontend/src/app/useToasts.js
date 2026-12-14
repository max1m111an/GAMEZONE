import { useCallback, useEffect, useRef, useState } from "react";

export default function useToasts() {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id));
    setToasts((previous) =>
      previous.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast))
    );
    timers.current.set(id, setTimeout(() => {
      timers.current.delete(id);
      setToasts((previous) => previous.filter((toast) => toast.id !== id));
    }, 300));
  }, []);

  const notify = useCallback((message, type = "info") => {
    const id = ++nextId.current;
    setToasts((previous) => [...previous.slice(-3), { id, message, type }]);
    timers.current.set(id, setTimeout(() => dismiss(id), 3200));
  }, [dismiss]);

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      activeTimers.forEach((timer) => clearTimeout(timer));
      activeTimers.clear();
    };
  }, []);

  return { toasts, notify, dismiss };
}
