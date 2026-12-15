import { createElement } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuthState } from "react-firebase-hooks/auth";
import Layout from "../components/Layout";
import GuestBanner from "../components/GuestBanner";
import { auth } from "../utils/firebaseConfig";
import { landingSearchFrom } from "../utils/landingSearch";
import { HOME_SECTIONS } from "../widgets/registry";
import { useGoalsSet } from "../hooks/useGoalsSet";
import { useToday } from "../hooks/useToday";
import { requestOnboarding } from "../utils/firstRun";
import { Target } from "lucide-react";
import { ROUTES } from "../routes";
import InstallCard from "../components/InstallCard";
import AskMyData from "../components/AskMyData";

const greeting = (name) => {
  const h = new Date().getHours();
  const hi = h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  return name ? `${hi}, ${name}` : hi;
};

// Home: a dashboard. Every page of the app adds one summary tile (src/widgets/registry.js); tapping it opens that page.
// Logging food by meal lives on Nutrition.
export default function Home() {
  const { search } = useLocation();
  const [user, authLoading] = useAuthState(auth);
  const goals = useGoalsSet();
  const today = useToday(); // the date line and the tiles roll over to the new day when the page is open at midnight

  // Campaign links (/?q=paneer%20tikka&qty=2) used to search here; the search now lives on Nutrition.
  if (landingSearchFrom(search)) return <Navigate to={`${ROUTES.nutrition}${search}`} replace />;

  const first = user?.displayName?.split(" ")[0];
  return (
    <Layout>
      <div className="-mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
        <h1 className="text-xl font-bold" data-day={today}>{greeting(first)}</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">{new Date(`${today}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</p>
      </div>

      {!authLoading && !user && <GuestBanner />}
      <InstallCard />

      {/* No goals yet: ask for them instead of presenting default targets as the person's own. */}
      {goals.loaded && !goals.set && (
        <div className="flex items-center gap-3 rounded-2xl bg-blue-50 px-3 py-2 text-sm text-blue-900 dark:bg-blue-900/20 dark:text-blue-100" data-testid="goals-nudge">
          <Target size={18} className="shrink-0" />
          <p className="flex-1">Set your goals to get daily targets. Until then the tiles show default targets.</p>
          <button onClick={requestOnboarding} className="shrink-0 rounded-full bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700">Set goals</button>
        </div>
      )}

      {HOME_SECTIONS.map((section) => (
        <section key={`${section.id}-${today}`} aria-labelledby={`home-${section.id}`} className="-mb-2 space-y-2 last:mb-0">
          {section.ownHeader ? null : <div className="flex items-baseline justify-between gap-2">
            <h2 id={`home-${section.id}`} className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">{section.title}</h2>
            {section.hint && <span className="text-xs text-gray-500 dark:text-gray-400">{section.hint()}</span>}
          </div>}
          {/* "tiles": the day, two across. "board": one full-width widget. */}
          <div className={section.layout === "tiles" ? "grid grid-cols-2 gap-3" : ""}>
            {section.widgets.map(({ id, Widget }) => <div key={id} data-widget={id} className="contents">{createElement(Widget)}</div>)}
          </div>
        </section>
      ))}

      <AskMyData />
    </Layout>
  );
}
