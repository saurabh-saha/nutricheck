import { CalendarDays, ChevronDown, X } from "lucide-react";
import { getTodayDate, formatDate } from "../utils/nutritionTracker";

// "All dates ▾" / "Today ▾" chip: tap to pick a day from the calendar.
export default function DayChip({ value, onChange }) {
  const today = getTodayDate();
  const y = new Date(); y.setDate(y.getDate() - 1);
  const label = !value ? "All dates" : value === today ? "Today" : value === formatDate(y) ? "Yesterday"
    : new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  return (
    <div className="flex items-center gap-1">
      <div className="relative flex min-h-11 items-center gap-1.5 overflow-hidden rounded-full border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
        <CalendarDays size={15} className="text-blue-600" />
        {label}
        <ChevronDown size={14} className="text-gray-400" />
        <input
          type="date"
          value={value || ""}
          max={today}
          onChange={(e) => onChange(e.target.value || null)}
          onClick={(e) => e.currentTarget.showPicker?.()}
          aria-label="Show entries for a date"
          className="absolute inset-0 h-full w-full min-w-0 cursor-pointer appearance-none opacity-0"
        />
      </div>
      {value && (
        <button type="button" onClick={() => onChange(null)} aria-label="Show all dates"
          className="grid h-11 w-11 place-items-center rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800">
          <X size={16} />
        </button>
      )}
    </div>
  );
}
