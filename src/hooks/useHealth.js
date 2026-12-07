import { useCallback, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { hasConsent, listReports } from "../utils/health/store";
import { loadProfile } from "../utils/profile";
import { latestMarkers } from "../utils/health/markers";
import { guidanceFor } from "../utils/health/rules";

// Sex for the reference food targets comes from the profile (the one place it is set). Unknown: the neutral default in targets.js.
export const personFromProfile = (profile) => ({ sex: profile?.sex === "female" ? "female" : profile?.sex === "male" ? "male" : null });

/**
 * The signed-in person's health reports and the food guidance from them.
 * Before consent nothing health-related is read. `loaded` is false until the first answer.
 * Health data is never cached on the device: it is read from the account each time.
 */
export function useHealth() {
  const [state, setState] = useState({ loaded: false, signedIn: false, consented: false, person: personFromProfile(null), reports: [] });

  const load = useCallback(async () => {
    if (!auth.currentUser) { setState({ loaded: true, signedIn: false, consented: false, person: personFromProfile(null), reports: [] }); return; }
    try {
      if (!(await hasConsent())) { setState({ loaded: true, signedIn: true, consented: false, person: personFromProfile(null), reports: [] }); return; }
      const [profile, reports] = await Promise.all([loadProfile().catch(() => null), listReports()]);
      setState({ loaded: true, signedIn: true, consented: true, person: personFromProfile(profile), reports });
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
