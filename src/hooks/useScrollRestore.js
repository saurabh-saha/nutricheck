import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/**
 * Remember where this page was scrolled to and, when the person comes back with the Back button (a POP navigation),
 * put them there once `ready` (the content the page height depends on has loaded). Positions live in sessionStorage.
 */
export function useScrollRestore(ready) {
  const { pathname } = useLocation();
  const type = useNavigationType();
  const key = `nutricheck-scroll:${pathname}`;

  useEffect(() => {
    let raf = 0;
    const save = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { try { sessionStorage.setItem(key, String(Math.round(window.scrollY))); } catch { /* private mode */ } }); };
    window.addEventListener("scroll", save, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", save); };
  }, [key]);

  useEffect(() => {
    if (!ready || type !== "POP") return;
    let y = 0;
    try { y = Number(sessionStorage.getItem(key)) || 0; } catch { /* private mode */ }
    if (y > 0) requestAnimationFrame(() => window.scrollTo(0, y));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
}
