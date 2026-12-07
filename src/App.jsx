import { Routes, Route, useLocation, Navigate } from "react-router-dom";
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
import { HEALTH_PATH, LEGACY_HEALTH_PATH } from "./utils/health/routes";
import Terms from "./pages/Terms";
import Admin from "./pages/Admin";
import WelcomeModal from "./components/WelcomeModal";
import { Toaster } from "./components/ui/toaster";
import { useState, useEffect } from "react";
import { registerWelcomeHandler } from "./utils/firebaseLogin";
import { trackPageView } from "./utils/track";

// The old /health address: same section, new place (the query and #section carry over).
function LegacyHealth() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: HEALTH_PATH, search, hash }} replace />;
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
          <Route path="/track" element={<NutritionTracker />} />
          <Route path="/history" element={<History />} />
          <Route path="/workout" element={<Workout />} />
          <Route path="/meditate" element={<Meditate />} />
          <Route path="/water" element={<Water />} />
          <Route path={HEALTH_PATH} element={<Health />} />
          <Route path={LEGACY_HEALTH_PATH} element={<LegacyHealth />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/profile/nutrition" element={<ProfileNutrition />} />
          <Route path="/planner" element={<GymPlanner />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/videos" element={<AdminVideos />} />
          <Route path="/settings" element={<Settings />} />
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
