// Pull-to-refresh maths with no DOM in it, so it can be tested on its own.
export const PTR_THRESHOLD = 70; // px of indicator travel needed before letting go refreshes
export const PTR_MAX = 110;      // the indicator never travels further than this
const RESISTANCE = 0.5;          // the finger moves twice as far as the indicator
const DEAD_ZONE = 8;             // finger px before a drag counts as a pull (a tap or a sloppy scroll is not one)

/** Indicator travel for a finger drag of `dy` px: damped, capped, and 0 for upward/short drags. */
export const pullDistance = (dy) => (dy > DEAD_ZONE ? Math.min(PTR_MAX, (dy - DEAD_ZONE) * RESISTANCE) : 0);

/** 'idle' (nothing), 'pulling' (keep pulling), 'ready' (release now to refresh). */
export const pullPhase = (distance, threshold = PTR_THRESHOLD) => (distance <= 0 ? 'idle' : distance >= threshold ? 'ready' : 'pulling');

/** Pull-to-refresh is only for the installed app on a touch screen; browsers and desktops have their own. */
export const ptrEnabled = ({ standalone, touch }) => Boolean(standalone && touch);

/** A drag may start only from the very top of the page, with one finger, with nothing else (dialog, field, busy refresh) in charge. */
export const canStartPull = ({ scrollY, touches, blocked, busy }) => scrollY <= 0 && touches === 1 && !blocked && !busy;

/** Can the page tell the drag is mainly sideways? Then it is a swipe in a row, not a pull. */
export const isMostlyHorizontal = (dx, dy) => Math.abs(dx) > Math.abs(dy);
