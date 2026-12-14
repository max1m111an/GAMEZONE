import { useLayoutEffect, useRef, useState } from "react";

export default function HeaderMenu({ activeItem, children, className, ...props }) {
  const menuRef = useRef(null);
  const [indicator, setIndicator] = useState(null);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    const link = menu.querySelector("a[aria-current]");
    if (!link) {
      setIndicator(null);
      return;
    }

    function measure() {
      setIndicator({
        transform: `translate(${link.offsetLeft}px, ${link.offsetTop}px)`,
        width: link.offsetWidth,
        height: link.offsetHeight,
      });
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(menu);
    for (const item of menu.children) {
      if (item !== menu.firstElementChild) observer.observe(item);
    }
    return () => observer.disconnect();
  }, [activeItem]);

  return (
    <nav ref={menuRef} className={`header-menu ${className}`} {...props}>
      <span
        className={indicator ? "nav-indicator is-ready" : "nav-indicator"}
        style={indicator}
        aria-hidden="true"
      />
      {children}
    </nav>
  );
}
