// Where Health and its food side live. Every health link comes from here, so a route rename is one edit (and in App.jsx).
// Health is its own area (results only, /health). Food guidance, supplements and targets are the "Food" tab of the Goals page.
export const HEALTH_PATH = "/health";
export const HEALTH_GOALS_PATH = "/health/goals"; // goals per lab marker ("reduce how much")
export const LEGACY_HEALTH_PATH = "/profile/health"; // the first home of Health: redirected
export const FOOD_GOALS_PATH = "/profile/nutrition"; // the Goals page (targets); its old ?tab=food redirects to FOOD_PATH
export const FOOD_PATH = "/nutrition/food"; // Food, a page under "Your goals"
export const HISTORY_HEALTH_PATH = "/history?type=health";
export const NUTRITION_PATH = "/track"; // for "add this food" from the Goals page

export const foodLink = () => FOOD_PATH;
export const healthEditLink = (reportId) => `${HEALTH_PATH}?edit=${reportId}`;

/** Where an old /profile/health link goes now: food focus links go to the Food tab, everything else to the Health results (an edit link keeps its report id). */
export function legacyTarget({ search = "", hash = "" } = {}) {
  const params = new URLSearchParams(search);
  const food = params.get("tab") === "food" || String(hash).replace(/^#/, "") === "food-focus";
  if (food) return { pathname: FOOD_PATH, search: "", hash: "" };
  const edit = params.get("edit");
  return { pathname: HEALTH_PATH, search: edit ? `?edit=${encodeURIComponent(edit)}` : "", hash: "" };
}
