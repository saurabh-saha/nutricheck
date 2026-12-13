import { ChevronDown } from "lucide-react"

/** A small dropdown shaped like a pill (History's Food / Exercise, the chart's body part).  options: [{ value, label }] */
export default function SelectPill({ value, onChange, options, ariaLabel }) {
  return (
    <span className="relative inline-flex items-center">
      <select value={value} aria-label={ariaLabel} onChange={(e) => onChange(e.target.value)}
        className="min-h-11 appearance-none rounded-full border border-gray-200 bg-white py-1.5 pl-3.5 pr-9 text-sm font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <ChevronDown size={15} aria-hidden className="pointer-events-none absolute right-3 text-gray-400" />
    </span>
  )
}
