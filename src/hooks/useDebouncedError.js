// A validation message that waits for the person to stop typing (F-757): "3" on the way to "34" must not shout "ages 13 and up".
// `error` is the message for the current value ("" when fine); `valueKey` changes on every keystroke. The message is shown only once the value has rested
// for `delay` ms, or at once after flush() (blur, Next). It goes away at once when the value becomes fine. Every keystroke and unmount clear the timer.
// A value that is already there when the field first appears (a saved profile) is judged straight away.
import { useCallback, useEffect, useRef, useState } from "react";

export const ERROR_DELAY_MS = 1200;

export function useDebouncedError(error, valueKey, delay = ERROR_DELAY_MS) {
  const [judged, setJudged] = useState(true);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    setJudged(false);
    const id = setTimeout(() => setJudged(true), delay);
    return () => clearTimeout(id);
  }, [valueKey, delay]);
  const flush = useCallback(() => setJudged(true), []);
  return { error: judged ? error : "", flush };
}
