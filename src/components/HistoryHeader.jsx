import AreaBadge from "./AreaBadge";

/**
 * The top of every History tab: the title row (one colour badge, "History", and optionally a day chip on the right), then a second row with the
 * area switcher and a short count. Same markup, same place for every tab, so nothing moves when the area changes.
 */
export default function HistoryHeader({ switcher, right = null, summary = null }) {
  return (
    <div data-testid="history-header">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <AreaBadge area="history" />
          <h1 className="text-2xl font-bold">History</h1>
        </div>
        {right}
      </div>
      <div className="mt-2 flex items-center gap-3">
        {switcher}
        {summary}
      </div>
    </div>
  );
}
