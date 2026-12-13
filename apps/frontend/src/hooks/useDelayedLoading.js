import { useEffect, useState } from "react";

// Индикатор загрузки показывается только если запрос длится дольше delay.
// Благодаря этому быстрые ответы не вызывают мигания скелетона.
export default function useDelayedLoading(loading, delay = 200) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!loading) {
      setVisible(false);
      return undefined;
    }

    const timeoutId = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(timeoutId);
  }, [loading, delay]);

  return Boolean(loading && visible);
}
