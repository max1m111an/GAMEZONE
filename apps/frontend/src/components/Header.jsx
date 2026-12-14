import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon.jsx";

// Часы обновляются раз в секунду — переиспользуем один форматтер.
const timeFormat = new Intl.DateTimeFormat("ru-RU", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function Header({
  title,
  navItems,
  activeItem,
  favoritesCount,
  onFavoritesClick,
  account,
}) {
  const [now, setNow] = useState(() => new Date());
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });
  const [bump, setBump] = useState(false);

  const navRef = useRef(null);
  const prevCount = useRef(favoritesCount);

  useEffect(() => {
    const intervalId = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    function handleScroll() {
      setIsScrolled(window.scrollY > 24);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // «Подпрыгивание» счётчика избранного, когда добавили новый элемент
  useEffect(() => {
    if (favoritesCount > prevCount.current) {
      setBump(true);
      const timeoutId = setTimeout(() => setBump(false), 450);
      prevCount.current = favoritesCount;
      return () => clearTimeout(timeoutId);
    }
    prevCount.current = favoritesCount;
    return undefined;
  }, [favoritesCount]);

  // Подсветка-«ползунок» под активным пунктом меню
  useLayoutEffect(() => {
    const nav = navRef.current;
    const link = nav.querySelector("a.active");
    if (!link) {
      setIndicator((prev) => ({ ...prev, ready: false }));
      return;
    }

    function measure() {
      setIndicator({ left: link.offsetLeft, width: link.offsetWidth, ready: true });
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    observer.observe(link);
    return () => observer.disconnect();
  }, [activeItem, navItems]);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    function handleKey(event) {
      if (event.key === "Escape") setIsMenuOpen(false);
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [isMenuOpen]);

  const time = timeFormat.format(now);

  const headerClass = [
    isScrolled ? "is-scrolled" : "",
    isMenuOpen ? "menu-open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <header className={headerClass}>
      <button
        type="button"
        className="burger"
        aria-label={isMenuOpen ? "Закрыть меню" : "Открыть меню"}
        aria-expanded={isMenuOpen}
        aria-controls="main-nav"
        onClick={() => setIsMenuOpen((open) => !open)}
      >
        <span />
        <span />
        <span />
      </button>

      <nav id="main-nav" className="nav" ref={navRef} aria-label="Основное меню">
        <span
          className={indicator.ready ? "nav-indicator is-ready" : "nav-indicator"}
          style={{
            transform: `translateX(${indicator.left}px)`,
            width: indicator.width,
          }}
          aria-hidden="true"
        />
        {navItems.map((item) => (
          <Link
            key={item.target}
            to={item.to}
            className={item.label === activeItem ? "active" : ""}
            aria-current={item.label === activeItem ? (item.to.includes("#") ? "location" : "page") : undefined}
            onClick={() => setIsMenuOpen(false)}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <span id="live-clock">
        <span className="clock-dot" aria-hidden="true" />
        {time}
      </span>

      <div className="header-end">
        <div className="header-actions">
          {account && (
            <div className="header-account" onClick={() => setIsMenuOpen(false)}>
              {account}
            </div>
          )}

          <button
            type="button"
            className={bump ? "fav-counter is-bumping" : "fav-counter"}
            onClick={() => {
              setIsMenuOpen(false);
              onFavoritesClick();
            }}
            aria-label={`Избранное: ${favoritesCount}`}
          >
            <Icon name="heart" size={18} />
            <span>{favoritesCount}</span>
          </button>
        </div>
        <Link
          to={navItems[0].to}
          className="brand"
          aria-label={title}
          onClick={() => setIsMenuOpen(false)}
        >
          <span className="brand-logo" aria-hidden="true">
            <Icon name="gamepad" size={26} viewBox="0 1.62 24 24" />
          </span>
          <h1 className="glitch" data-text={title}>
            {title}
          </h1>
        </Link>
      </div>
    </header>
  );
}

export default memo(Header);
