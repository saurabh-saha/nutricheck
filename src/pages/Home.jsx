import { createElement, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuthState } from "react-firebase-hooks/auth";
import Layout from "../components/Layout";
import GuestBanner from "../components/GuestBanner";
import { auth } from "../utils/firebaseConfig";
import { landingSearchFrom } from "../utils/landingSearch";
import { HOME_SECTIONS } from "../widgets/registry";
import ChatLauncher from "../chat/ChatLauncher";

const greeting = (name) => {
  const h = new Date().getHours();
  const hi = h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  return name ? `${hi}, ${name}` : hi;
};

// Home: a dashboard. Every page of the app adds one summary tile (src/widgets/registry.js); tapping it opens that page.
// Logging food by meal lives on Track.
export default function Home() {
  const { search } = useLocation();
  const [user, authLoading] = useAuthState(auth);
  // Bumped when the chat saves something, so the tiles remount and read the new numbers.
  const [rev, setRev] = useState(0);

  // Campaign links (/?q=paneer%20tikka&qty=2) used to search here; the search now lives on Track.
  if (landingSearchFrom(search)) return <Navigate to={`/track${search}`} replace />;

  const first = user?.displayName?.split(" ")[0];
  return (
    <Layout>
      <div className="-mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
        <h1 className="text-xl font-bold">{greeting(first)}</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">{new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</p>
      </div>

      {!authLoading && !user && <GuestBanner />}

      <ChatLauncher onSaved={() => setRev((r) => r + 1)} />

      {HOME_SECTIONS.map((section) => (
        <section key={section.id} aria-labelledby={`home-${section.id}`} className="-mb-2 space-y-2 last:mb-0">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id={`home-${section.id}`} className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">{section.title}</h2>
            {section.hint && <span className="text-xs text-gray-500 dark:text-gray-400">{section.hint()}</span>}
          </div>
          {/* "tiles": the day, two across. "mini": the widget draws its own four-across row. */}
          <div className={section.layout === "tiles" ? "grid grid-cols-2 gap-3" : ""}>
            {section.widgets.map(({ id, Widget }) => <div key={`${id}-${rev}`} data-widget={id} className="contents">{createElement(Widget)}</div>)}
          </div>
        </section>
      ))}

      {/* A plain <a>, not <Link>: /calories is a separate static page, not a route of this app. */}
      <p className="pt-2 text-center text-sm text-gray-500 dark:text-gray-400">
        <a href="/calories" className="underline underline-offset-2">Calories in common foods</a>
      </p>
    </Layout>
  );
}
