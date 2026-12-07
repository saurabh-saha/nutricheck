import { useCallback, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { hasConsent, listPeople, listReports, rememberedPerson, rememberPerson } from "../utils/health/store";
import { latestMarkers } from "../utils/health/markers";
import { guidanceFor } from "../utils/health/rules";

/**
 * One person's health reports and the food guidance from them.
 * Signed in only; before consent nothing health-related is read. `loaded` is false until the first answer.
 * Health data is never cached on the device: it is read from the account each time.
 */
export function useHealth() {
  const [state, setState] = useState({ loaded: false, signedIn: false, consented: false, people: [], personId: null, reports: [] });

  const load = useCallback(async (wantedId) => {
    if (!auth.currentUser) { setState({ loaded: true, signedIn: false, consented: false, people: [], personId: null, reports: [] }); return; }
    try {
      if (!(await hasConsent())) { setState({ loaded: true, signedIn: true, consented: false, people: [], personId: null, reports: [] }); return; }
      const people = await listPeople();
      const personId = [wantedId, rememberedPerson(), "me"].find((id) => id && people.some((p) => p.id === id));
      const reports = await listReports(personId);
      setState({ loaded: true, signedIn: true, consented: true, people, personId, reports });
    } catch {
      // Never log what failed to load: it may carry document paths. The page shows "couldn't load".
      setState((s) => ({ ...s, loaded: true, signedIn: true, failed: true }));
    }
  }, []);

  useEffect(() => onAuthStateChanged(auth, () => { load(); }), [load]);

  const person = state.people.find((p) => p.id === state.personId) || null;
  const markers = useMemo(() => latestMarkers(state.reports), [state.reports]);
  const guidance = useMemo(() => guidanceFor(markers), [markers]);
  const choose = useCallback((id) => { rememberPerson(id); load(id); }, [load]);

  return { ...state, person, markers, guidance, reload: () => load(state.personId), choose };
}
