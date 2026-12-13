import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { createScrollStore, scrollAction, restoreScroll } from "../utils/scrollRestore";

/**
 * One scroll rule for the whole app (F-721): Back/Forward (and a reload) return to where that page was left, even when its content loads after
 * the navigation; a new page starts at the top; a query-only change on the same page (?day=, ?filter=) does not move the page.
 * Mounted once, inside the router.
 */
export function useRouteScroll() {
  const location = useLocation();
  const type = useNavigationType();
  const store = useRef(null);
  const keyRef = useRef(location.key);
  const prev = useRef(null);
  const cancel = useRef(() => {});
  if (!store.current) store.current = createScrollStore();
  keyRef.current = location.key; // updated while rendering, so the scroll events of the NEW page never overwrite the old page's saved spot

  useEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
    let t = 0;
    const save = () => { clearTimeout(t); t = setTimeout(() => store.current.set(keyRef.current, window.scrollY), 80); };
    const flush = () => store.current.set(keyRef.current, window.scrollY);
    window.addEventListener("scroll", save, { passive: true });
    window.addEventListener("pagehide", flush);
    return () => { clearTimeout(t); window.removeEventListener("scroll", save); window.removeEventListener("pagehide", flush); };
  }, []);

  useEffect(() => {
    cancel.current();
    const action = scrollAction({ type, prev: prev.current, next: location });
    prev.current = { pathname: location.pathname, search: location.search };
    if (action === "restore") cancel.current = restoreScroll(store.current.get(location.key) ?? 0);
    else if (action === "top") { cancel.current = () => {}; window.scrollTo(0, 0); store.current.set(location.key, 0); }
  }, [location, type]);
}
