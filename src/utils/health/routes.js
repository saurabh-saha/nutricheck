// Where the Health page lives and its sections. Every health link uses these, so a route rename is one edit here (and in App.jsx).
// The Health section lives under Profile; saved reports are listed in History. One place to change when routes are renamed.
export const HEALTH_PATH = "/profile/health";
export const LEGACY_HEALTH_PATH = "/health"; // old links keep working: redirected to HEALTH_PATH
export const HISTORY_HEALTH_PATH = "/history?type=health";
export const FOOD_FOCUS_ID = "food-focus";
export const DOCTOR_NOTES_ID = "doctor-notes";
export const OTHER_RESULTS_ID = "other-results";
export const healthLink = (sectionId) => (sectionId ? `${HEALTH_PATH}#${sectionId}` : HEALTH_PATH);
export const healthEditLink = (reportId) => `${HEALTH_PATH}?edit=${reportId}`;

// The Nutrition page, for "add this food" from the Health page. A route rename is one edit here (and in App.jsx).
export const NUTRITION_PATH = "/track";

// The Health section is a set of tabs. Deep links: /profile/health?tab=results|food|notes, or the older section anchors (#food-focus, #doctor-notes).
export const TABS = [
  { id: "results", label: "Results" },
  { id: "food", label: "Food focus" },
  { id: "notes", label: "Doctor notes" },
];
export const TAB_FOR_ANCHOR = { [FOOD_FOCUS_ID]: "food", [DOCTOR_NOTES_ID]: "notes", [OTHER_RESULTS_ID]: "notes" };
const TAB_KEY = "nutricheck-health-tab"; // which tab was last open (an id only, no health data)

/** The tab a URL asks for: ?tab=…, else an anchor, else null. */
export function tabFromUrl({ search = "", hash = "" } = {}) {
  const raw = new URLSearchParams(search).get("tab");
  const t = raw === "doctor" ? "notes" : raw; // "doctor" was the first name of the notes tab
  if (TABS.some((x) => x.id === t)) return t;
  return TAB_FOR_ANCHOR[String(hash).replace(/^#/, "")] || null;
}
export const rememberTab = (id, storage = globalThis.sessionStorage) => { try { storage?.setItem(TAB_KEY, id); } catch { /* private mode */ } };
export const rememberedTab = (storage = globalThis.sessionStorage) => { try { const t = storage?.getItem(TAB_KEY); return TABS.some((x) => x.id === t) ? t : null; } catch { return null; } };
/** The tab to show: the URL's, else the last one used, else Results. */
export const pickTab = (url, storage) => tabFromUrl(url) || rememberedTab(storage) || "results";
export const healthTabLink = (id) => `${HEALTH_PATH}?tab=${id}`;
