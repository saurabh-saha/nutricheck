import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { getTrackerHistory } from "../utils/nutritionTracker";

// Several Home widgets read the food log at once: share one request while it is in flight.
let inflight = null;
const fetchLog = () => (inflight ||= getTrackerHistory().finally(() => { inflight = null; }));

/** The whole food log (guest: this device, signed in: the account): { history, loaded }. */
export function useFoodLog() {
  const [history, setHistory] = useState([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    const off = onAuthStateChanged(auth, () => {
      fetchLog().then((all) => { if (alive) setHistory(all); }).catch(() => {}).finally(() => { if (alive) setLoaded(true); });
    });
    return () => { alive = false; off(); };
  }, []);
  return { history, loaded };
}
