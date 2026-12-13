import { createElement } from "react";
import { Search, Pencil, Trash2, ChevronDown } from "lucide-react";
import { formatDay } from "../utils/historyFilter";
import HistoryHeader from "./HistoryHeader";
import DayChip from "./DayChip";
import { Skeleton } from "./ui/skeleton";

/**
 * The top of every History tab, identical everywhere: title row (History badge + date-filter pill), the area switcher with a count, then the
 * search box. `children` (a guest banner, say) sit between the header and the search.
 */
export function HistoryToolbar({ switcher, count, loading = false, day, onDay, query, onQuery, placeholder, children = null }) {
  return (
    <>
      <HistoryHeader switcher={switcher} right={<DayChip value={day} onChange={onDay} />}
        summary={loading ? <Skeleton className="h-3 w-16" /> : <span className="text-sm text-gray-500 dark:text-gray-400" data-testid="history-count">{count}</span>} />
      {children}
      <label className="relative block">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
        <input type="search" className="w-full rounded border bg-white py-2 pl-9 pr-3 text-gray-800 placeholder:text-gray-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
          placeholder={placeholder} aria-label={placeholder} value={query} onChange={(e) => onQuery(e.target.value)} />
      </label>
    </>
  );
}

/** One day: a compact header (date left, summary right) and hairline-separated rows. */
export function HistoryDayCard({ date, summary, label, children }) {
  return (
    <section aria-label={label || formatDay(date)} data-testid="history-day" className="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
      <header className="flex justify-between bg-gray-100 px-3 py-2 text-sm font-medium dark:bg-gray-800">
        <span>{formatDay(date)}</span>
        <span className="text-gray-500 dark:text-gray-400">{summary}</span>
      </header>
      <div className="divide-y divide-gray-200 dark:divide-gray-700">{children}</div>
    </section>
  );
}

/** One row: leading icon, bold title with an optional small uppercase tag, a muted detail line, then edit and delete icons (each optional), or an expand chevron with its `panel` (Goals history, F-760). */
export function HistoryRow({ icon, title, tag, detail, busy = false, onEdit, onDelete, editLabel, deleteLabel, expanded, onToggle, toggleLabel, panel }) {
  const row = (
    <div data-testid="history-row" className="flex items-center gap-2 p-3">
      {icon}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium leading-snug">{title}</span>
          {tag && <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-600 dark:bg-gray-700 dark:text-gray-300">{tag}</span>}
        </div>
        {detail && <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{detail}</div>}
      </div>
      {onEdit && <button type="button" onClick={onEdit} disabled={busy} aria-label={editLabel} className="rounded p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-700"><Pencil size={16} /></button>}
      {onDelete && <button type="button" onClick={onDelete} disabled={busy} aria-label={deleteLabel} className="rounded p-2 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:hover:bg-red-900/30"><Trash2 size={16} /></button>}
      {onToggle && <button type="button" onClick={onToggle} aria-expanded={Boolean(expanded)} aria-label={toggleLabel} className="grid h-11 w-11 shrink-0 place-items-center rounded text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"><ChevronDown size={18} aria-hidden className={`transition-transform motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`} /></button>}
    </div>
  );
  // With an expander the row is followed by its panel (a sibling, so the card's hairline separates them); without one the markup is exactly what it was.
  return onToggle ? <>{row}{expanded && panel}</> : row;
}

/** The round leading icon for a row. */
export function RowIcon({ icon, tone }) {
  return <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-white ${tone}`} aria-hidden>{createElement(icon, { size: 18 })}</span>;
}

export function ShowMore({ left, onMore }) {
  if (left <= 0) return null;
  return <button type="button" onClick={onMore} className="w-full rounded border border-gray-300 py-2 hover:bg-gray-100 dark:border-gray-600 dark:hover:bg-gray-800">Show more ({left} left)</button>;
}

/** "Nothing logged on this day." with a way back to every date. */
export const NoDay = ({ text, onAll }) => <p className="text-gray-500 dark:text-gray-400">{text} <button type="button" onClick={onAll} className="font-medium text-blue-600 dark:text-blue-400">Show all dates</button></p>;

export const EmptyText = ({ children }) => <p className="text-gray-500 dark:text-gray-400">{children}</p>;
