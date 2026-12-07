import { useCallback, useEffect, useState } from "react";
import { getGoals, saveGoals } from "../utils/health/store";

/** The person's goals per lab marker (edited goals, markers added, markers removed): one small owner-only document. */
export function useHealthGoals(enabled) {
  const [state, setState] = useState({ loaded: false, saved: { goals: {}, tracked: [], removed: [], intervalMonths: 6 } });
  const load = useCallback(async () => {
    if (!enabled) { setState((s) => ({ ...s, loaded: true })); return; }
    try { setState({ loaded: true, saved: await getGoals() }); } catch { setState((s) => ({ ...s, loaded: true })); } // never log: paths
  }, [enabled]);
  useEffect(() => { load(); }, [load]);
  const update = useCallback(async (fn) => { const next = fn(state.saved); setState({ loaded: true, saved: next }); await saveGoals(next); }, [state.saved]);
  return { ...state, update };
}
