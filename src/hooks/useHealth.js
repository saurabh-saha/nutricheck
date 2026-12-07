import { useCallback, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { hasConsent, getOwner, listReports } from "../utils/health/store";
import { latestMarkers } from "../utils/health/markers";
import { guidanceFor } from "../utils/health/rules";

/**
 * The signed-in person's health reports and the food guidance from them.
 * Before consent nothing health-related is read. `loaded` is false until the first answer.
 * Health data is never cached on the device: it is read from the account each time.
 */
export function useHealth() {
  const [state, setState] = useState({ loaded: false, signedIn: false, consented: false, person: null, reports: [] });

  const load = useCallback(async () => {
    if (!auth.currentUser) { setState({ loaded: true, signedIn: false, consented: false, person: null, reports: [] }); return; }
    try {
      if (!(await hasConsent())) { setState({ loaded: true, signedIn: true, consented: false, person: null, reports: [] }); return; }
      const [person, reports] = await Promise.all([getOwner(), listReports()]);
      setState({ loaded: true, signedIn: true, consented: true, person, reports });
    } catch {
      // Never log what failed to load: it may carry document paths. The page shows "couldn't load".
      setState((s) => ({ ...s, loaded: true, signedIn: true, failed: true }));
    }
  }, []);

  useEffect(() => onAuthStateChanged(auth, () => { load(); }), [load]);

  const markers = useMemo(() => latestMarkers(state.reports), [state.reports]);
  const guidance = useMemo(() => guidanceFor(markers), [markers]);
  return { ...state, markers, guidance, reload: load };
}
