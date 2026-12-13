import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { loadProfileFromFirestore, saveProfileToFirestore } from "../utils/firebaseLogin";
import { useIntake } from "../context/ProfileContext";
import Onboarding from "./Onboarding";
import { toast } from "../hooks/use-toast";
import { decideFirstRun, GOALS_KEPT_NOTICE, readProfile, PROFILE_KEY, ONBOARDING_DONE_KEY, OPEN_ONBOARDING_EVENT, NO_WELCOME_PATHS } from "../utils/firstRun";
import { ROUTES } from "../routes";
import { safeSetItem } from "../utils/safeStorage.js";

const readJson = (key) => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; } };

/**
 * The first-run welcome, mounted once in App so it appears on whichever page a new visitor opens first.
 * Once per device (or per new account); never for an account that already has a saved profile.
 * `suspended` holds it back while the sign-in welcome is on screen.
 */
export default function FirstRunGate({ suspended = false, onDone }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { setRecommendedIntake } = useIntake();
  const [show, setShow] = useState(false);
  const run = useRef(0);

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    const id = ++run.current;
    let remote = null;
    if (user) remote = await loadProfileFromFirestore().catch(() => undefined);
    if (id !== run.current) return; // a newer sign-in / sign-out superseded this one
    const d = decideFirstRun({ flag: localStorage.getItem(ONBOARDING_DONE_KEY), localProfile: readProfile(), uid: user?.uid ?? null, remote });
    if (d.adopt) {
      safeSetItem(PROFILE_KEY, JSON.stringify(d.adopt));
      if (remote?.recommendedIntake) setRecommendedIntake(remote.recommendedIntake);
      if (d.replaced) toast(GOALS_KEPT_NOTICE);
    }
    if (d.upload) saveProfileToFirestore(d.upload, readJson("recommendedIntake") || undefined).catch((e) => console.error("Couldn't save profile:", e));
    setShow(d.show);
  }), [setRecommendedIntake]);

  // The "Set your goals" nudge on Home reopens it.
  useEffect(() => {
    const open = () => setShow(true);
    window.addEventListener(OPEN_ONBOARDING_EVENT, open);
    return () => window.removeEventListener(OPEN_ONBOARDING_EVENT, open);
  }, []);

  if (!show || suspended || NO_WELCOME_PATHS.includes(pathname)) return null;
  return <Onboarding onDone={() => { setShow(false); onDone?.(); }} onLogFirstMeal={() => navigate(ROUTES.nutrition, { state: { openAdd: true } })} />;
}
