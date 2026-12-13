// Last week's goal score (F-758) from the stored daily snapshots: null while loading, then lastWeekScore()'s answer. Refreshes when today's snapshot is written.
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { getGoalScores, SCORES_EVENT } from "../utils/goalScoreStore";
import { lastWeekScore } from "../utils/goalScoreLog";

export function useLastWeek() {
  const [last, setLast] = useState(null);
  useEffect(() => {
    let alive = true;
    const load = () => getGoalScores().then((m) => { if (alive) setLast(lastWeekScore(m, new Date())); }).catch(() => {});
    const off = onAuthStateChanged(auth, load);
    window.addEventListener(SCORES_EVENT, load);
    return () => { alive = false; off?.(); window.removeEventListener(SCORES_EVENT, load); };
  }, []);
  return last;
}
