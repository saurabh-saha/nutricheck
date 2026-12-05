import { useState } from "react";
import { Pencil } from "lucide-react";
import { weightGrams, convertAmount, amountFromGrams, countUnitFor, unitInfo } from "../utils/units";

/**
 * "~250 g" next to an amount. Tap it to type the weight in grams (the amount
 * becomes grams, and nutrition rescales); "Use bowl" returns to a count.
 * Renders nothing when we don't know the weight of this food.
 */
export default function WeightEdit({ item, quantity, unit, onChange, name = "this food" }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const grams = weightGrams(item, quantity, unit);
  if (grams == null) return null;
  const exact = unit === "g";
  const back = exact ? countUnitFor(item) : null;

  const start = () => { setText(String(grams)); setEditing(true); };
  const commit = () => {
    const next = amountFromGrams(text);
    if (next && !(exact && next.quantity === grams)) onChange(next);
    setEditing(false);
  };

  if (editing) {
    return (
      <label className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 ring-1 ring-blue-500 dark:bg-gray-700">
        <input
          type="number" inputMode="numeric" min="1" max="5000" autoFocus
          value={text} onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.target.select()} onBlur={commit}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setEditing(false); }}
          aria-label={`Weight of ${name} in grams`}
          className="w-14 bg-transparent text-xs font-semibold text-gray-900 focus:outline-none dark:text-white"
        />
        <span className="text-xs text-gray-500 dark:text-gray-300">g</span>
      </label>
    );
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={start} aria-label={`Edit weight of ${name}, currently ${exact ? "" : "about "}${grams} grams`}
        className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700 active:scale-95 dark:bg-gray-700 dark:text-gray-200">
        {exact ? "" : "~"}{grams} g <Pencil size={11} className="text-gray-400" />
      </button>
      {back && (
        <button type="button" onClick={() => { const c = convertAmount(item, quantity, "g", back); if (c) onChange(c); }}
          className="text-xs font-medium text-blue-600 dark:text-blue-400">
          Use {unitInfo(back)?.label.toLowerCase()}
        </button>
      )}
    </span>
  );
}
