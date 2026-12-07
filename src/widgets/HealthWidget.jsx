import { HeartPulse } from "lucide-react";
import { HomeTile } from "../components/HomeWidget";
import { useHealth } from "../hooks/useHealth";
import { getTodayDate } from "../utils/nutritionTracker";
import { cycleStatus, cleanInterval } from "../utils/health/reportCycle";
import { useHealthGoals } from "../hooks/useHealthGoals";
import { HEALTH_PATH } from "../utils/health/routes";

const short = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** Health: the last report, how many results are out of range, and when the next report is due. Tap to open the results. */
export default function HealthWidget() {
  const h = useHealth();
  const has = h.loaded && h.consented && h.reports.length > 0;
  const goals = useHealthGoals(has);
  const c = cycleStatus(h.reports.map((r) => r.date), getTodayDate(), cleanInterval(goals.saved.intervalMonths));
  const out = h.markers.filter((m) => m.flag === "low" || m.flag === "high").length;
  const elapsed = has ? Math.min(100, Math.max(0, Math.round(((183 - Math.max(0, c.days)) / 183) * 100))) : 0;
  return (
    <HomeTile title="Health" icon={HeartPulse} tone="rose" to={HEALTH_PATH} loading={!h.loaded}
      value={has ? `${out} out of range` : "No report yet"} pct={elapsed} bar={c.state === "overdue" ? "bg-rose-500" : c.state === "now" || c.state === "soon" ? "bg-amber-400" : "bg-emerald-500"}
      caption={has ? `Last ${short(h.reports[0].date)} · next ${c.label}` : "Add your lab report"} />
  );
}
