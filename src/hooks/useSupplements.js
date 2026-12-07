import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { listSupplements, saveSupplement, deleteSupplement, setTaken } from "../utils/health/supplementStore";

/** The signed-in person's supplement log (owner-only in Firestore). Only reads when `enabled` (a saved report and consent exist). */
export function useSupplements(enabled = true) {
  const [state, setState] = useState({ loaded: false, list: [], failed: false });
  const load = useCallback(async () => {
    if (!enabled || !auth.currentUser) { setState({ loaded: true, list: [], failed: false }); return; }
    try { setState({ loaded: true, list: await listSupplements(), failed: false }); }
    catch { setState((s) => ({ ...s, loaded: true, failed: true })); } // never log: the error may carry document paths
  }, [enabled]);
  useEffect(() => onAuthStateChanged(auth, () => { load(); }), [load]);

  const save = useCallback(async (raw, id) => { await saveSupplement(raw, id); await load(); }, [load]);
  const remove = useCallback(async (id) => { await deleteSupplement(id); await load(); }, [load]);
  // Tick or untick a scheduled day: show it at once, then save.
  const tick = useCallback(async (supp, date, value) => {
    setState((s) => ({ ...s, list: s.list.map((x) => (x.id === supp.id ? { ...x, taken: { ...(x.taken || {}), ...(value ? { [date]: true } : {}) } } : x)) }));
    try { await setTaken(supp, date, value); } finally { await load(); }
  }, [load]);
  return { ...state, save, remove, tick, reload: load };
}
