import { getTodayDate, formatDate } from "./nutritionTracker"

// "Today", "Yesterday", "Tomorrow" or "Sat, 5 Dec": the label for a day (local days).
export const dayLabel = (iso) => {
  const today = getTodayDate()
  const y = new Date(); y.setDate(y.getDate() - 1)
  if (iso === today) return "Today"
  if (iso === formatDate(y)) return "Yesterday"
  const t = new Date(); t.setDate(t.getDate() + 1)
  if (iso === formatDate(t)) return "Tomorrow"
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })
}
