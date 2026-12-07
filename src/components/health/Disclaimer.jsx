import { ShieldAlert } from "lucide-react";
import { DISCLAIMER } from "../../utils/health/rules";

/** The standing "not medical advice" line. */
export default function Disclaimer({ className = "" }) {
  return (
    <p className={`flex gap-2 rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-900/20 dark:text-amber-100 ${className}`}>
      <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
      <span>{DISCLAIMER}</span>
    </p>
  );
}
