import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <main className="page-enter">
      <section className="hero hero--compact">
        <div className="hero-glow" aria-hidden="true" />
        <h2 className="hero-title">
          404 — <span className="gradient-text">страница не найдена</span>
        </h2>
        <p>Похоже, такой страницы в GameZone нет.</p>
        <div className="hero-actions">
          <Link to="/" className="btn">
            Вернуться на главную
          </Link>
        </div>
      </section>
    </main>
  );
}
