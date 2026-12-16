import { GENRES } from "../features/catalog/genres.js";
import { memo, useMemo, useState } from "react";
import { uploadUrl } from "../shared/api/request.js";
import Reveal from "./Reveal.jsx";
import Icon from "./Icon.jsx";
import useDelayedLoading from "../hooks/useDelayedLoading.js";

const GENRE_LABEL = Object.fromEntries(GENRES.map((g) => [g.id, g.label]));

function initials(title) {
  return title
    .split(/\s+/)
    .filter((word) => /[A-Za-zА-Яа-я0-9]/.test(word[0]))
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function GameCard({ game, index, isFavorite, onToggleFavorite, busy }) {
  const [failed, setFailed] = useState(null);
  const cover = uploadUrl(game.coverUrl);
  return (
    <article
      className={`game-card genre-${game.genre}`}
      style={{ "--i": index }}
    >
      <div className="game-cover">
        {cover && failed !== cover
          ? <img className="game-image" src={cover} alt="" loading="lazy"
              onError={() => setFailed(cover)} />
          : <span className="game-initials">{initials(game.title)}</span>}
        {game.hot && <span className="game-hot">🔥 Хит</span>}
        <button
          type="button"
          className={isFavorite ? "game-fav is-active" : "game-fav"}
          onClick={() => onToggleFavorite(game)}
          disabled={busy}
          aria-label={isFavorite ? "Убрать из избранного" : "Добавить в избранное"}
          aria-pressed={isFavorite}
        >
          <Icon name="heart" size={18} />
        </button>
      </div>

      <div className="game-body">
        <span className="game-genre">{GENRE_LABEL[game.genre] ?? game.genre}</span>
        <h3>{game.title}</h3>
        <div className="game-meta">
          <span className="game-rating" title="Рейтинг">
            <Icon name="star" size={15} /> {Number(game.rating).toFixed(1)}
          </span>
          <span title="Формат матча">{game.format}</span>
        </div>
        <div className="game-footer">
          <span className="game-price">
            {game.price} ₽<small>/час</small>
          </span>
        </div>
      </div>
    </article>
  );
}

// Игры приходят с сервера; сортируем по рейтингу — от самых популярных.
function Catalog({ games = [], favorites, loading, error, onRetry }) {
  const sortedGames = useMemo(
    () => [...games].sort((a, b) => Number(b.rating) - Number(a.rating)),
    [games]
  );
  const showSkeleton = useDelayedLoading(loading);

  return (
    <div className="section-block catalog" id="catalog">
      <Reveal className="section-head">
        <span className="section-kicker">Каталог</span>
        <h2>Во что сыграем?</h2>
        <p>Отмечайте сердечком игры, которые хотите попробовать.</p>
      </Reveal>

      {showSkeleton && sortedGames.length === 0 && (
        <div className="games-grid" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, index) => (
            <div className="game-skeleton" key={index}>
              <span className="skeleton-bar game-skeleton-cover" />
              <div className="game-skeleton-body">
                <span className="skeleton-bar skeleton-bar--short" />
                <span className="skeleton-bar" />
                <span className="skeleton-bar skeleton-bar--short" />
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="status-error catalog-note">
          Не удалось загрузить игры: {error}{" "}
          <button type="button" className="link-button" onClick={onRetry}>
            Повторить
          </button>
        </p>
      )}

      {!loading && !error && sortedGames.length === 0 && (
        <p className="catalog-note">В каталоге пока нет игр. Добавьте их в разделе «Администрирование → Игры».</p>
      )}

      <div className={`games-grid data-fade ${sortedGames.length ? "is-visible" : ""}`} aria-busy={loading}>
        {sortedGames.map((game, index) => (
          <GameCard
            key={game.id}
            game={game}
            index={index}
            isFavorite={favorites.hasGame(game)}
            onToggleFavorite={favorites.toggleGame}
            busy={favorites.busy}
          />
        ))}
      </div>
    </div>
  );
}

export default memo(Catalog);
