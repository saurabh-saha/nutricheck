import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { listSupplements } from "../utils/health/supplementStore";
import { getSupplementCache, isFresh, setSupplementCache, onSupplementCache, clearSupplementCache } from "../utils/health/supplementCache";
import { readPending, applyPending, dueCount } from "../utils/health/supplementTracker";
import { getTodayDate } from "../utils/nutritionTracker";

/** How many supplements are due today and not ticked, for the dot on the Nutrition tab. 0 when signed out. One small read per few minutes at most. */
export function useSupplementDue() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const show = (list) => setCount(list ? dueCount(applyPending(list, readPending()), getTodayDate()) : 0);
    show(getSupplementCache());
    const off = onSupplementCache(show);
    const offAuth = onAuthStateChanged(auth, (user) => {
      if (!user) { clearSupplementCache(); return; }
      if (isFresh()) { show(getSupplementCache()); return; }
      listSupplements().then(setSupplementCache).catch(() => {}); // never log: the error may carry document paths
    });
    return () => { off(); offAuth(); };
  }, []);
  return count;
}
