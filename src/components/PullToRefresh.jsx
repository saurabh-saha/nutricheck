import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { PTR_THRESHOLD, pullDistance, pullPhase, ptrEnabled, canStartPull, isMostlyHorizontal } from '../utils/pullToRefresh';
import { refreshApp } from '../lib/refreshApp';

// Things that own their own touch: fields, dialogs/sheets/menus, and anything that scrolls on its own.
const OWN_TOUCH = 'input,textarea,select,[contenteditable="true"],[role="dialog"],[role="menu"],[role="listbox"],[data-radix-popper-content-wrapper]';

function scrollsOnItsOwn(el) {
  for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (/(auto|scroll)/.test(s.overflowX) && n.scrollWidth > n.clientWidth) return true;
    if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight) return true;
  }
  return false;
}

const isInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true || localStorage.ptrTest === '1'; //TMPTEST
const isTouch = () => navigator.maxTouchPoints > 0 || 'ontouchstart' in window;

/** Pull down from the top of the page to refresh. Installed app on a touch screen only. */
export default function PullToRefresh() {
  const [enabled] = useState(() => typeof window !== 'undefined' && ptrEnabled({ standalone: isInstalled(), touch: isTouch() }));
  const [dist, setDist] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [top, setTop] = useState(0);
  const g = useRef({ active: false, startX: 0, startY: 0, dist: 0, busy: false });
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!enabled) return undefined;
    const s = g.current;
    const reset = () => { s.active = false; s.dist = 0; setDist(0); };

    const onStart = (e) => {
      const blocked = e.target.closest?.(OWN_TOUCH) || document.body.hasAttribute('data-scroll-locked') || scrollsOnItsOwn(e.target);
      s.active = false;
      if (!canStartPull({ scrollY: window.scrollY, touches: e.touches.length, blocked: Boolean(blocked), busy: s.busy })) return;
      s.active = true; s.dist = 0;
      s.startX = e.touches[0].clientX; s.startY = e.touches[0].clientY;
      setTop(document.querySelector('header')?.getBoundingClientRect().bottom ?? 0);
    };
    const onMove = (e) => {
      if (!s.active) return;
      if (e.touches.length !== 1 || window.scrollY > 0) { reset(); return; }
      const dx = e.touches[0].clientX - s.startX;
      const dy = e.touches[0].clientY - s.startY;
      if (s.dist === 0 && isMostlyHorizontal(dx, dy)) { s.active = false; return; }
      s.dist = pullDistance(dy);
      if (s.dist > 0 && e.cancelable) e.preventDefault(); // stop iOS's own rubber-band while we draw ours
      setDist(s.dist);
    };
    const onEnd = () => {
      if (!s.active) return;
      const go = pullPhase(s.dist) === 'ready';
      s.active = false; s.dist = 0;
      if (!go) { setDist(0); return; }
      s.busy = true;
      setRefreshing(true);
      setDist(PTR_THRESHOLD);
      refreshApp();
    };
    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', reset, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', reset);
    };
  }, [enabled]);

  if (!enabled) return null;
  const phase = refreshing ? 'ready' : pullPhase(dist);
  const visible = dist > 0 || refreshing;
  return (
    <>
      {/* Spoken once: what is happening */}
      <div role="status" aria-live="polite" className="sr-only">{refreshing ? 'Refreshing' : ''}</div>
      <div aria-hidden="true" data-testid="ptr-indicator"
        className="pointer-events-none fixed left-0 right-0 z-30 flex justify-center"
        style={{ top, opacity: visible ? 1 : 0, transform: `translateY(${Math.max(0, dist - 44)}px)`, transition: reduce || dist > 0 && !refreshing ? 'none' : 'transform 200ms ease, opacity 200ms ease' }}>
        <span className="mt-2 grid h-9 w-9 place-items-center rounded-full bg-white text-blue-600 shadow-md ring-1 ring-gray-200 dark:bg-gray-800 dark:text-blue-400 dark:ring-gray-700">
          <RefreshCw size={18} strokeWidth={2.4}
            className={refreshing && !reduce ? 'animate-spin' : ''}
            style={{ transform: refreshing ? undefined : `rotate(${Math.min(dist / PTR_THRESHOLD, 1) * 270}deg)`, opacity: phase === 'ready' ? 1 : 0.6 }} />
        </span>
      </div>
    </>
  );
}
