import { useMemo } from "react";
import { History } from "lucide-react";
import HomeWidget from "../components/HomeWidget";
import { useFoodLog } from "../hooks/useFoodLog";
import { lastDaysLogged } from "../utils/homeSummary";

const letter = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "narrow" });

/** History: the last seven days, filled when food was logged. */
export default function HistoryWidget() {
  const { history, loaded } = useFoodLog();
  const days = useMemo(() => lastDaysLogged(history.map((e) => e.date)), [history]);
  const n = days.filter((d) => d.logged).length;

  return (
    <HomeWidget title="History" icon={History} tone="slate" to="/history" loading={!loaded}>
      <p className="flex h-7 items-baseline gap-1.5"><b className="text-xl leading-7">{n}</b><span className="text-sm text-gray-500 dark:text-gray-400">of 7 days logged</span></p>
      <div className="mt-1.5 flex gap-1" role="img" aria-label={`Food logged on ${n} of the last 7 days`}>
        {days.map((d) => (
          <span key={d.date} className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-medium ${d.logged ? "bg-emerald-500 text-white" : "bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"}`}>{letter(d.date)}</span>
        ))}
      </div>
      <p className="mt-1.5 flex min-h-4 items-center text-xs text-gray-500 dark:text-gray-400">{n ? "Tap to see every day" : "Your log will show up here"}</p>
    </HomeWidget>
  );
}
