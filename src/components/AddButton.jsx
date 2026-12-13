import { Plus } from "lucide-react"

/** The quiet "+ Add" used in lists: blue text, no fill. `label` is the word after the plus ("Add", "Set"). */
export default function AddButton({ label = "Add", onClick, ariaLabel, className = "" }) {
  return (
    <button type="button" onClick={onClick} aria-label={ariaLabel}
      className={`flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-medium text-blue-600 hover:bg-blue-50 active:scale-95 dark:text-blue-400 dark:hover:bg-blue-900/30 ${className}`}>
      <Plus size={16} /> {label}
    </button>
  )
}
