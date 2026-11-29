// The look shared by the day's lists (meals on Track, today's exercises on Workout): a soft card with
// plain rows split by thin lines.

/** The card. */
export default function ListCard({ children, className = "", ...rest }) {
  return <section className={`rounded-3xl bg-gray-50 p-2 dark:bg-gray-800/70 ${className}`} {...rest}>{children}</section>
}

/** A row inside it; every row after the first gets the divider above it. `flush`: no padding, for a row that is one big button. */
export function ListRow({ children, first = false, flush = false, className = "" }) {
  return <div className={`${flush ? "" : "p-2"} ${first ? "" : "border-t border-gray-200 dark:border-gray-700"} ${className}`}>{children}</div>
}
