import { HeartPulse } from "lucide-react";
import { HomeTile } from "../components/HomeWidget";
import { useHealth } from "../hooks/useHealth";
import { getTodayDate } from "../utils/nutritionTracker";
import { cycleStatus, cleanInterval } from "../utils/health/reportCycle";
import { useHealthGoals } from "../hooks/useHealthGoals";
import { goalRows, goalState } from "../utils/health/healthGoals";
import { HEALTH_PATH } from "../utils/health/routes";

/** Health: the last report, how many results are out of range, and when the next report is due. Tap to open the results. */
export default function HealthWidget() {
  const h = useHealth();
  const has = h.loaded && h.consented && h.reports.length > 0;
  const goals = useHealthGoals(has);
  const c = cycleStatus(h.reports.map((r) => r.date), getTodayDate(), cleanInterval(goals.saved.intervalMonths));
  // The same goals the Health goals page shows (one function, one saved document).
  const rows = has && goals.loaded ? goalRows(h.reports, h.markers, goals.saved) : [];
  const improving = rows.filter((r) => goalState(r) === "improving").length;
  const out = h.markers.filter((m) => m.flag === "low" || m.flag === "high").length;
  const elapsed = has ? Math.min(100, Math.max(0, Math.round(((183 - Math.max(0, c.days)) / 183) * 100))) : 0;
  return (
    <HomeTile title="Health" icon={HeartPulse} tone="rose" to={HEALTH_PATH} loading={!h.loaded}
      value={has ? `${out} out of range` : "No report yet"} pct={elapsed} bar={c.state === "overdue" ? "bg-rose-500" : c.state === "now" || c.state === "soon" ? "bg-amber-400" : "bg-emerald-500"}
      caption={has ? `${rows.length ? `${rows.length} goal${rows.length === 1 ? "" : "s"}, ${improving} improving · ` : ""}next ${c.label}` : "Add your lab report"} />
  );
}
