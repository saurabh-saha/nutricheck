import { Routes, Route, Navigate, useLocation } from "react-router-dom";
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
import Terms from "./pages/Terms";
import Admin from "./pages/Admin";
import WelcomeModal from "./components/WelcomeModal";
import { Toaster } from "./components/ui/toaster";
import { useState, useEffect } from "react";
import { registerWelcomeHandler } from "./utils/firebaseLogin";
import { trackPageView } from "./utils/track";

function LegacyRedirect({ to }) {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
}

export default function App() {
  const [welcome, setWelcome] = useState({ show: false, name: "", isNew: false });

  // Register the handler once so loginWithGoogle can trigger the modal
  useEffect(() => {
    registerWelcomeHandler(setWelcome);
  }, []);

  // One page_view per screen (the URL keeps any utm_* tags for attribution).
  const { pathname } = useLocation();
  useEffect(() => { trackPageView(pathname); }, [pathname]);

  return (
    <DarkModeProvider>
      <IntakeProvider>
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
          {/* Old URLs (bookmarks, the installed app, Google): same page at its new address, query and #hash kept. */}
          {LEGACY_REDIRECTS.map(({ from, to }) => <Route key={from} path={from} element={<LegacyRedirect to={to} />} />)}
        </Routes>

        <Toaster />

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
