import { useRouteScroll } from "./hooks/useRouteScroll";
import { Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ROUTES, LEGACY_REDIRECTS } from "./routes";
import { IntakeProvider } from "./context/ProfileContext";
import { DarkModeProvider } from "./context/DarkModeContext";
import NutritionTracker from "./pages/NutritionTracker";
import Profile from "./pages/Profile";
import ProfileNutrition from "./pages/ProfileNutrition";
import GymPlanner from "./pages/GymPlanner";
import AdminVideos from "./pages/AdminVideos";
import Settings from "./pages/Settings"
import Home from "./pages/Home";
import History from "./pages/History";
import Workout from "./pages/Workout";
import Meditate from "./pages/Meditate";
import Water from "./pages/Water";
import Health from "./pages/Health";
import HealthGoals from "./pages/HealthGoals";
import Food from "./pages/Food";
import GoalTracker from "./pages/GoalTracker";
import { legacyTarget as legacyHealthTarget } from "./utils/health/routes";
import Terms from "./pages/Terms";
import Admin from "./pages/Admin";
import NotFound from "./pages/NotFound";
import WelcomeModal from "./components/WelcomeModal";
import FirstRunGate from "./components/FirstRunGate";
import { Toaster } from "./components/ui/toaster";
import { useState, useEffect, Fragment } from "react";
import { registerWelcomeHandler } from "./utils/firebaseLogin";
import { trackPageView } from "./utils/track";

// The old /profile/health address: food links go to the Food page, everything else to the Health results.
function LegacyHealth() {
  const { search, hash } = useLocation();
  return <Navigate to={legacyHealthTarget({ search, hash })} replace />;
}

function LegacyRedirect({ to }) {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
}

export default function App() {
  const [welcome, setWelcome] = useState({ show: false, name: "", isNew: false });
  const navigate = useNavigate();
  const [goalsEpoch, setGoalsEpoch] = useState(0); // bumped when the welcome ends, so every page re-reads the goals it just set

  // Register the handler once so loginWithGoogle can trigger the modal. Signing in lands on Home (not on whatever page was open).
  useEffect(() => {
    registerWelcomeHandler((w) => {
      setWelcome(w);
      if (w?.show) navigate("/", { replace: true });
    });
  }, [navigate]);

  // One page_view per screen (the URL keeps any utm_* tags for attribution).
  const { pathname } = useLocation();
  useEffect(() => { trackPageView(pathname); }, [pathname]);
  useRouteScroll(); // Back returns to where the page was left; a new page starts at the top (F-721)

  return (
    <DarkModeProvider>
      <IntakeProvider>
        <Fragment key={goalsEpoch}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path={ROUTES.nutrition} element={<NutritionTracker />} />
          <Route path={ROUTES.nutritionGoals} element={<ProfileNutrition />} />
          <Route path={ROUTES.history} element={<History />} />
          <Route path={ROUTES.body} element={<Workout />} />
          <Route path={ROUTES.bodyGoals} element={<GymPlanner />} />
          <Route path={ROUTES.mind} element={<Meditate />} />
          <Route path={ROUTES.hydration} element={<Water />} />
          <Route path={ROUTES.terms} element={<Terms />} />
          <Route path={ROUTES.profile} element={<Profile />} />
          <Route path={ROUTES.admin} element={<Admin />} />
          <Route path={ROUTES.adminVideos} element={<AdminVideos />} />
          <Route path={ROUTES.settings} element={<Settings />} />
          <Route path={ROUTES.health} element={<Health />} />
          <Route path={ROUTES.healthGoals} element={<HealthGoals />} />
          <Route path={ROUTES.food} element={<Food />} />
          <Route path={ROUTES.goals} element={<GoalTracker />} />
          {/* Old URLs (bookmarks, the installed app, Google): same page at its new address, query and #hash kept. */}
          {LEGACY_REDIRECTS.map(({ from, to }) => <Route key={from} path={from} element={from === "/profile/health" ? <LegacyHealth /> : <LegacyRedirect to={to} />} />)}
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Fragment>

        <Toaster />

        {/* First-run welcome, from whichever page is opened first */}
        <FirstRunGate suspended={welcome.show} onDone={() => setGoalsEpoch((e) => e + 1)} />

        {/* Celebration Popup */}
        <WelcomeModal
          name={welcome.name}
          isNew={welcome.isNew}
          show={welcome.show}
          onClose={() => setWelcome({ show: false, name: "", isNew: false })}
        />
      </IntakeProvider>
    </DarkModeProvider>
  );
}
