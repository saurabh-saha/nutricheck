import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { useIntake } from "../context/ProfileContext";
import { loadProfile } from "../utils/profile";
import { goalsAreSet } from "../utils/firstRun";

/**
 * Has this person (or this device, for a guest) set goals yet? { set, loaded }.
 * Until they have, Home shows a "Set your goals" nudge and labels the default numbers instead of presenting them as goals.
 */
export function useGoalsSet() {
  const { recommendedIntake, intakeLoaded } = useIntake();
  const [profileSet, setProfileSet] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => onAuthStateChanged(auth, () => {
    loadProfile().then((p) => setProfileSet(goalsAreSet(p))).catch(() => {}).finally(() => setLoaded(true));
  }), []);
  return { set: Boolean(recommendedIntake) || profileSet, loaded: loaded && intakeLoaded };
}
