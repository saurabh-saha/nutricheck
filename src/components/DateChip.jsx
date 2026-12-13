import { CalendarDays, ChevronDown } from "lucide-react"
import { getTodayDate, formatDate, CHART_DAYS } from "../utils/nutritionTracker"

const dayLabel = (iso) => {
  const today = getTodayDate()
  const y = new Date(); y.setDate(y.getDate() - 1)
  if (iso === today) return "Today"
  if (iso === formatDate(y)) return "Yesterday"
  const t = new Date(); t.setDate(t.getDate() + 1)
  if (iso === formatDate(t)) return "Tomorrow"
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })
}

// Compact date chip (Add food sheet and home page): shows "Today"; tapping opens the native calendar.
// `ahead`: how many days after today can be picked (0 for logging; the Workout page looks ahead to plan).
export default function DateChip({ value, onChange, ahead = 0 }) {
  // Worked out each render (cheap): after midnight the range moves on with the calendar.
  const t = new Date()
  const m = new Date(t); m.setDate(t.getDate() - (CHART_DAYS - 1))
  const x = new Date(t); x.setDate(t.getDate() + ahead)
  const min = formatDate(m), max = formatDate(x)
  return (
    // A div (not a label) with overflow hidden: the invisible date input can only be
    // tapped inside the chip, even where Safari draws date inputs larger.
    <div className="relative flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 overflow-hidden rounded-full border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
      <CalendarDays size={15} className="shrink-0 text-blue-600" />
      {dayLabel(value)}
      <ChevronDown size={14} className="shrink-0 text-gray-400" />
      <input
        type="date"
        value={value}
        min={min}
        max={max}
        // A typed date outside the range (tomorrow when logging) is ignored, not just greyed out in the picker.
        onChange={(e) => { const v = e.target.value; if (v && v >= min && v <= max) onChange(v) }}
        onClick={(e) => e.currentTarget.showPicker?.()}
        aria-label="Date"
        tabIndex={-1}
        className="absolute inset-0 h-full w-full min-w-0 cursor-pointer appearance-none opacity-0"
      />
    </div>
  )
}

