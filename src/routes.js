// The app's URL structure: /<area> and /<area>/<subpage>. See docs/routes.md. Plain data + helpers (no React) so tests
// can check the router, the redirects and public/_redirects against the same list.

export const ROUTES = {
  home: "/",
  nutrition: "/nutrition",
  nutritionGoals: "/nutrition/goals",
  food: "/nutrition/food",
  body: "/body",
  bodyGoals: "/body/goals",
  hydration: "/hydration",
  mind: "/mind",
  health: "/health",
  healthGoals: "/health/goals",
  goals: "/goals",
  history: "/history",
  profile: "/profile",
  settings: "/settings",
  terms: "/terms",
  admin: "/admin",
  adminVideos: "/admin/videos",
};

// Old URL -> new URL. Each one is a <Navigate replace> in App.jsx and a 301 in public/_redirects (query and #hash are kept).
export const LEGACY_REDIRECTS = [
  { from: "/track", to: ROUTES.nutrition },
  { from: "/profile/nutrition", to: ROUTES.nutritionGoals },
  { from: "/workout", to: ROUTES.body },
  { from: "/planner", to: ROUTES.bodyGoals },
  { from: "/water", to: ROUTES.hydration },
  { from: "/meditate", to: ROUTES.mind },
  { from: "/profile/health", to: ROUTES.health }, // the first home of Health (App.jsx sends its ?tab=food links to Food)
];

// History shows one area at a time: /history?filter=<area>. No filter means nutrition.
export const HISTORY_FILTERS = ["nutrition", "body", "hydration", "mind", "health", "supplements", "weight", "goals"];
export const DEFAULT_HISTORY_FILTER = "nutrition";

// The old /history?type=<x> values.
export const LEGACY_HISTORY_TYPES = { food: "nutrition", exercise: "body", water: "hydration", meditation: "mind", health: "health" };

// Where the current weight is edited (Profile, the "You" card), landing on the weight field; `from=goal` adds a way back to the goal weight card.
export const UPDATE_WEIGHT_PATH = `${ROUTES.profile}?focus=weight&from=goal`;
export const GOAL_WEIGHT_PATH = `${ROUTES.nutritionGoals}#weight`;

// The page "up" from a path: where Back goes when there is no earlier page in this tab (a direct open or a reload), so it never does nothing
// or leaves the app. Pages with no entry here sit under Home.
export function parentRoute(pathname, search = "") {
  if (pathname === ROUTES.profile && new URLSearchParams(search).get("from") === "goal") return GOAL_WEIGHT_PATH;
  const parents = {
    [ROUTES.nutritionGoals]: ROUTES.profile, [ROUTES.food]: ROUTES.profile, [ROUTES.healthGoals]: ROUTES.health,
    [ROUTES.bodyGoals]: ROUTES.body, [ROUTES.adminVideos]: ROUTES.admin,
  };
  return parents[pathname] || ROUTES.home;
}

/** A real calendar day as YYYY-MM-DD that is not after `today` (the same local-day string the day chips use), else null. */
export function validHistoryDay(value, today) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00`);
  if (Number.isNaN(d.getTime()) || `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` !== value) return null;
  return today && value > today ? null : value;
}

/** /history?filter=<area>&day=<YYYY-MM-DD>: `day` (the page's chosen day) opens History on that one day. Ignored when it is not a valid day. */
export const historyPath = (area, day) => {
  const q = [];
  if (area && area !== DEFAULT_HISTORY_FILTER) q.push(`filter=${area}`);
  if (validHistoryDay(day)) q.push(`day=${day}`);
  return q.length ? `${ROUTES.history}?${q.join("&")}` : ROUTES.history;
};

/** The filter a History URL asks for (the new ?filter=, else an old ?type=), always one of HISTORY_FILTERS. */
export function historyFilterFrom(params) {
  const f = params.get("filter");
  if (HISTORY_FILTERS.includes(f)) return f;
  return LEGACY_HISTORY_TYPES[params.get("type")] || DEFAULT_HISTORY_FILTER;
}

// Tab title per page (Home keeps the long title from index.html, which search engines read).
export const PAGE_TITLES = {
  [ROUTES.nutrition]: "Nutrition", [ROUTES.body]: "Body", [ROUTES.hydration]: "Hydration", [ROUTES.mind]: "Mind",
  [ROUTES.bodyGoals]: "Workout plan", [ROUTES.health]: "Health", [ROUTES.healthGoals]: "Health goals", [ROUTES.food]: "Food", [ROUTES.nutritionGoals]: "Goals", [ROUTES.history]: "History", [ROUTES.goals]: "Goal tracker",
  [ROUTES.profile]: "Profile", [ROUTES.settings]: "Settings", [ROUTES.admin]: "Admin", [ROUTES.adminVideos]: "Exercise videos",
  [ROUTES.terms]: "Terms & disclaimer",
};

/** Where an old path goes, keeping the query and hash; null if the path is not an old one. */
export function legacyTarget(pathname, search = "", hash = "") {
  const hit = LEGACY_REDIRECTS.find((r) => r.from === pathname);
  return hit ? `${hit.to}${search}${hash}` : null;
}
