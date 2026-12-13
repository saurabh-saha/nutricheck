import { useEffect, useState } from "react";
import { getWeightLog, WEIGHT_EVENT } from "../utils/weightStore";
import { lockInfo, dayKey } from "../utils/weightLog";

/** The weight check-in log and where the weekly lock stands (F-730). Refreshes when any screen saves or deletes a check-in. */
export function useWeightLock() {
  const [log, setLog] = useState(null); // null until loaded
  useEffect(() => {
    let live = true;
    const load = () => getWeightLog().then((l) => { if (live) setLog(l); }).catch(() => { if (live) setLog({}); });
    load();
    window.addEventListener(WEIGHT_EVENT, load);
    return () => { live = false; window.removeEventListener(WEIGHT_EVENT, load); };
  }, []);
  const info = lockInfo(log || {}, dayKey(new Date()));
  return { loaded: log !== null, log: log || {}, ...info };
}
