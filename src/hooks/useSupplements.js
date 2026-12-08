import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { listSupplements, saveSupplement, deleteSupplement, setTaken } from "../utils/health/supplementStore";
import { setSupplementCache } from "../utils/health/supplementCache";
import { readPending, writePending, addPending, dropPending, applyPending, nowTime } from "../utils/health/supplementTracker";

/** The signed-in person's supplement log (owner-only in Firestore). Only reads when `enabled` (a saved report and consent exist). */
export function useSupplements(enabled = true) {
  const [state, setState] = useState({ loaded: false, list: [], failed: false });
  // Ticks not yet saved are kept on the device and shown on top of what was loaded, so today's tick works offline and survives a reload.
  const load = useCallback(async () => {
    if (!enabled || !auth.currentUser) { setState({ loaded: true, list: [], failed: false }); return; }
    try {
      const list = await listSupplements();
      setSupplementCache(list);
      setState({ loaded: true, list: applyPending(list, readPending()), failed: false });
      flush(list);
    } catch { setState((s) => ({ ...s, loaded: true, failed: true })); } // never log: the error may carry document paths
  }, [enabled]);
  useEffect(() => onAuthStateChanged(auth, () => { load(); }), [load]);

  // Save the pending ticks (idempotent); each one is dropped from the device once the save is confirmed.
  const flush = (list) => {
    const pending = readPending();
    for (const [id, days] of Object.entries(pending)) {
      const supp = list.find((x) => x.id === id);
      if (!supp) { for (const d of Object.keys(days)) writePending(dropPending(readPending(), id, d)); continue; }
      for (const [d, v] of Object.entries(days)) setTaken(supp, d, v).then(() => writePending(dropPending(readPending(), id, d))).catch(() => {});
    }
  };

  const save = useCallback(async (raw, id) => { await saveSupplement(raw, id); await load(); }, [load]);
  const remove = useCallback(async (id) => { await deleteSupplement(id); await load(); }, [load]);
  // Tick or untick a scheduled day: kept on the device and shown at once, then saved; the tick records the time of day.
  const tick = useCallback(async (supp, date, value) => {
    const v = value ? (value === true ? nowTime() : value) : false;
    writePending(addPending(readPending(), supp.id, date, v));
    setState((s) => { const next = applyPending(s.list, { [supp.id]: { [date]: v } }); setSupplementCache(next); return { ...s, list: next }; });
    try { await setTaken(supp, date, v); writePending(dropPending(readPending(), supp.id, date)); await load(); }
    catch { /* stays on the device and is saved on the next load */ }
  }, [load]);
  return { ...state, save, remove, tick, reload: load };
}
