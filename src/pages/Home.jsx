import { createElement } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuthState } from "react-firebase-hooks/auth";
import Layout from "../components/Layout";
import GuestBanner from "../components/GuestBanner";
import { auth } from "../utils/firebaseConfig";
import { landingSearchFrom } from "../utils/landingSearch";
import { HOME_WIDGETS } from "../widgets/registry";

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

  // Campaign links (/?q=paneer%20tikka&qty=2) used to search here; the search now lives on Track.
  if (landingSearchFrom(search)) return <Navigate to={`/track${search}`} replace />;

  const first = user?.displayName?.split(" ")[0];
  return (
    <Layout>
      <div>
        <h1 className="text-2xl font-bold">{greeting(first)}</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
      </div>

      {!authLoading && !user && <GuestBanner />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {HOME_WIDGETS.map(({ id, Widget, wide }) => (
          <div key={id} data-widget={id} className={wide ? "sm:col-span-2" : ""}>{createElement(Widget)}</div>
        ))}
      </div>
    </Layout>
  );
}
