import { memo, useEffect, useRef, useState } from "react";
import Reveal from "./Reveal.jsx";
import Icon from "./Icon.jsx";

const LEAVE_MS = 320;

function Favorites({ favorites, kinds = {}, onRemove, onClear, busy, error, onRetry }) {
  const [leaving, setLeaving] = useState([]);
  const timers = useRef([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  // Сначала проигрываем анимацию исчезновения, потом удаляем из состояния
  function handleRemove(entry) {
    if (leaving.includes(entry.key)) return;
    setLeaving((prev) => [...prev, entry.key]);
    timers.current.push(
      setTimeout(() => {
        onRemove(entry);
        setLeaving((prev) => prev.filter((item) => item !== entry.key));
      }, LEAVE_MS)
    );
  }

  function handleClear() {
    setLeaving(favorites.map((entry) => entry.key));
    timers.current.push(
      setTimeout(() => {
        onClear();
        setLeaving([]);
      }, LEAVE_MS)
    );
  }

  return (
    <Reveal as="section" className="favorites" id="favorites">
      <div className="favorites-head">
        <h2>
          Избранное
          <span className="count-pill" key={favorites.length}>
            {favorites.length}
          </span>
        </h2>
        {favorites.length > 1 && (
          <button type="button" className="clear-btn" onClick={handleClear} disabled={busy || leaving.length > 0}>
            <Icon name="trash" size={16} />
            Очистить всё
          </button>
        )}
      </div>

      {error && <p role="alert">{error} <button className="link-button" onClick={onRetry}>Повторить</button></p>}
      {!error && !busy && favorites.length === 0 && (
        <p id="favorites-empty">
          <span className="empty-heart" aria-hidden="true">♡</span>
          Пока пусто — нажмите на сердечко у игры или услуги.
        </p>
      )}

      <ul id="favorites-list">
        {favorites.map((entry) => (
          <li
            key={entry.key}
            data-title={entry.title}
            className={leaving.includes(entry.key) ? "is-leaving" : ""}
          >
            <span className="fav-title">
              <Icon name="heart" size={16} className="fav-heart" />
              {entry.title}
              <span className="fav-kind">{entry.id ? "игра" : entry.service ? "услуга" : kinds[entry.title]}</span>
            </span>
            <button
              type="button"
              className="remove-fav-btn"
              disabled={busy || leaving.length > 0}
              onClick={() => handleRemove(entry)}
            >
              Удалить
            </button>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

export default memo(Favorites);
