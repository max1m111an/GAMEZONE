import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./request.js";

const REFRESH_MS = 5000;
const cache = new Map();
const emptyItems = [];

export default function useResource(path) {
  const [result, setResult] = useState(null);
  const request = useRef(null);
  const activePath = useRef(null);
  const current = result?.path === path ? result : null;
  const cached = cache.get(path);

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (activePath.current !== path) return;
    if (silent && request.current) return;
    request.current?.abort();

    const controller = new AbortController();
    request.current = controller;
    if (!silent && !cache.has(path)) {
      setResult({ path, loading: true, error: "" });
    }

    try {
      const data = await api(path, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const items = Array.isArray(data) ? data : emptyItems;
      const signature = JSON.stringify(items);
      if (cache.get(path)?.signature !== signature) {
        cache.set(path, { items, signature });
      }
      setResult((previous) =>
        previous?.path === path && previous.signature === signature && !previous.error
          ? previous
          : { path, signature, loading: false, error: "" }
      );
    } catch (err) {
      if (!controller.signal.aborted) {
        setResult({ path, loading: false, error: err.message });
      }
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, [path]);

  useEffect(() => {
    activePath.current = path;
    refresh();
    const poll = () => refresh({ silent: true });
    const intervalId = setInterval(poll, REFRESH_MS);
    window.addEventListener("focus", poll);
    return () => {
      activePath.current = null;
      clearInterval(intervalId);
      window.removeEventListener("focus", poll);
      request.current?.abort();
      request.current = null;
    };
  }, [refresh]);

  return {
    items: cached?.items ?? emptyItems,
    loading: current?.loading ?? !cached,
    error: current?.error ?? "",
    refresh,
  };
}
