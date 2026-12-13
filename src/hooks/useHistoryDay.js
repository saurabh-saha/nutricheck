import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { getTodayDate } from "../utils/nutritionTracker";
import { validHistoryDay } from "../routes";

/** The one day History is filtered to (?day=YYYY-MM-DD, validated, never in the future) or null for all dates; setting it rewrites the URL in place (replace). */
export function useHistoryDay() {
  const [params, setParams] = useSearchParams();
  const day = validHistoryDay(params.get("day"), getTodayDate());
  const setDay = useCallback((v) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set("day", v); else n.delete("day"); return n; }, { replace: true }), [setParams]);
  return [day, setDay];
}

/** The History search text (?q=), kept in the URL (replace) so a reload or Back keeps it; empty is omitted. */
export function useHistoryQuery() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("q") || "";
  const query = raw.slice(0, 80);
  const setQuery = useCallback((v) => setParams((p) => { const n = new URLSearchParams(p); const t = String(v || "").slice(0, 80); if (t) n.set("q", t); else n.delete("q"); return n; }, { replace: true }), [setParams]);
  return [query, setQuery];
}
