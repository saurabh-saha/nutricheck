import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Droplet, Dumbbell, Flower2, HeartPulse, Pill, Scale, Target, Utensils } from "lucide-react";

const AREAS = [
  { value: "nutrition", label: "Nutrition", icon: Utensils, tone: "bg-blue-500" },
  { value: "body", label: "Body", icon: Dumbbell, tone: "bg-orange-500" },
  { value: "hydration", label: "Hydration", icon: Droplet, tone: "bg-sky-500" },
  { value: "mind", label: "Mind", icon: Flower2, tone: "bg-violet-500" },
  { value: "health", label: "Health", icon: HeartPulse, tone: "bg-rose-500" },
  { value: "supplements", label: "Supplements", icon: Pill, tone: "bg-teal-500" },
  { value: "weight", label: "Weight", icon: Scale, tone: "bg-amber-500" },
  { value: "goals", label: "Goals", icon: Target, tone: "bg-indigo-500" },
];

const Tile = ({ area, size = "h-6 w-6", glyph = 14 }) => {
  const Icon = area.icon;
  return <span className={`grid ${size} shrink-0 place-items-center rounded-lg text-white ${area.tone}`} aria-hidden><Icon size={glyph} /></span>;
};

/** History's area switcher: a pill that opens a short list, each area with its own coloured icon (a native select can't show icons). */
export default function AreaSwitcher({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const current = AREAS.find((a) => a.value === value) || AREAS[0];

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <span ref={wrap} className="relative inline-block">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open} aria-label={`Showing ${current.label}. Change`}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gray-200 bg-white py-1 pl-1.5 pr-3 text-sm font-medium text-gray-700 active:scale-95 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
        <Tile area={current} />
        {current.label}
        <ChevronDown size={15} aria-hidden className={`text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul role="listbox" aria-label="What to show" className="absolute left-0 top-full z-30 mt-2 w-48 overflow-hidden rounded-2xl border border-gray-200 bg-white p-1 shadow-lg dark:border-gray-700 dark:bg-gray-800">
          {AREAS.map((a) => (
            <li key={a.value} role="option" aria-selected={a.value === value}>
              <button type="button" onClick={() => { setOpen(false); if (a.value !== value) onChange(a.value); }}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left text-sm font-medium text-gray-800 active:bg-gray-100 dark:text-gray-100 dark:active:bg-gray-700">
                <Tile area={a} size="h-8 w-8" glyph={16} />
                <span className="flex-1">{a.label}</span>
                {a.value === value && <Check size={16} className="text-blue-600 dark:text-blue-400" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}
