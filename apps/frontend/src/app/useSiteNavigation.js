import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const HOME_NAV = { label: "Главная", target: "home", to: "/" };
const NAV_ITEMS = [
  HOME_NAV,
  { label: "О нас", target: "about", to: "/about" },
  { label: "Услуги", target: "features", to: "/#features" },
  { label: "Игры", target: "catalog", to: "/#catalog" },
  { label: "Контакты", target: "contacts", to: "/#contacts" },
];
const SIGNED_IN_NAV_ITEMS = [
  ...NAV_ITEMS,
  { label: "Администрирование", target: "admin", to: "/admin" },
];
const HOME_SECTIONS = NAV_ITEMS.filter((item) => item === HOME_NAV || item.to.startsWith("/#"));

export default function useSiteNavigation(signedIn) {
  const navigate = useNavigate();
  const { pathname, hash, key } = useLocation();
  const items = signedIn ? SIGNED_IN_NAV_ITEMS : NAV_ITEMS;
  const [observed, setObserved] = useState(null);
  const scrollTimeout = useRef(null);

  const scrollToSection = useCallback((target) => {
    const section = document.getElementById(target);
    if (!section) return;
    clearTimeout(scrollTimeout.current);
    scrollTimeout.current = setTimeout(() => { scrollTimeout.current = null; }, 900);
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  useEffect(() => {
    const target = hash.slice(1);
    if (pathname === "/" && target) {
      scrollToSection(target);
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }

    return () => {
      clearTimeout(scrollTimeout.current);
      scrollTimeout.current = null;
    };
  }, [pathname, hash, key, scrollToSection]);

  useEffect(() => {
    if (pathname !== "/" || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver((entries) => {
      if (scrollTimeout.current !== null) return;
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setObserved({ key, target: visible.target.id });
    }, { rootMargin: "-35% 0px -55% 0px", threshold: [0, 0.25, 0.5] });

    for (const { target } of HOME_SECTIONS) {
      const section = document.getElementById(target);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [pathname, key]);

  const goToSection = useCallback((target) => {
    if (pathname !== "/") {
      navigate(`/#${target}`);
      return;
    }
    setObserved({ key, target });
    scrollToSection(target);
  }, [pathname, key, navigate, scrollToSection]);

  const active = pathname === "/"
    ? HOME_SECTIONS.find((item) => item.target === (observed?.key === key ? observed.target : hash.slice(1)))
      ?? HOME_NAV
    : items.find((item) => item.to === pathname);

  return { items, activeItem: active?.label, goToSection };
}
