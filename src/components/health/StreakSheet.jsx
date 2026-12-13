import { HEALTH_GOALS_PATH } from "../../utils/health/routes";
import { cycleStatus } from "../../utils/health/reportCycle";
import { COPY } from "../../utils/health/copy";
import AreaStreakSheet from "../AreaStreakSheet";
import { fmtStreakDate as fmt } from "../../utils/streakInfo";

/** The Health streak sheet: cycles in a row, what counts, the last and next report, the reminder link and Add report. Content only; the sheet is the shared one. */
export default function StreakSheet({ dates, today, months, onAdd, onClose }) {
  const c = cycleStatus(dates, today, months);
  const last = [...dates].sort().pop();
  return (
    <AreaStreakSheet label="Report streak" tone="bg-rose-500" onClose={onClose}
      title={c.state === "none" ? COPY.cycle.none : COPY.cycle.streak(c.streak)} what={[COPY.cycle.what(months)]}
      rows={last ? [["Last report", fmt(last)], ["Next report due", `${fmt(c.due)} (${c.label.replace(/^due /, "")})`]] : []}
      link={{ to: HEALTH_GOALS_PATH, label: COPY.cycle.change }} cta={{ label: "Add report", onClick: onAdd }} />
  );
}
