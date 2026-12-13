import { createContext, useContext, useState, useEffect } from "react";
import { auth, db } from "../utils/firebaseConfig";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { setTargetOverrides } from "../utils/health/targetOverrides";
import { safeSetItem } from "../utils/safeStorage.js";

const IntakeContext = createContext();

export function IntakeProvider({ children }) {
  const [recommendedIntake, setRecommendedIntake] = useState(null);
  const [intakeLoaded, setIntakeLoaded] = useState(false); // false until the saved goal has been looked up

  // Load from Firestore or localStorage
  useEffect(() => {
    async function loadIntake() {
      if (auth.currentUser) {
        // Try Firestore
        const snap = await getDoc(doc(db, "users", auth.currentUser.uid));
        if (snap.exists() && snap.data().recommendedIntake) {
          setRecommendedIntake(snap.data().recommendedIntake);
          safeSetItem("recommendedIntake", JSON.stringify(snap.data().recommendedIntake));
          return;
        }
      }
      // Fallback to localStorage
      const saved = localStorage.getItem("recommendedIntake");
      if (saved) {
        setRecommendedIntake(JSON.parse(saved));
      }
    }
    loadIntake().catch(() => {}).finally(() => setIntakeLoaded(true));
  }, []);

  // Save whenever recommendedIntake changes
  useEffect(() => {
    if (!recommendedIntake) return;

    // Always save to localStorage
    safeSetItem("recommendedIntake", JSON.stringify(recommendedIntake));

    // If logged in, also save to Firestore
    if (auth.currentUser) {
      setDoc(
        doc(db, "users", auth.currentUser.uid),
        { recommendedIntake },
        { merge: true }
      );
    }
  }, [recommendedIntake]);

  // The edited nutrient targets travel with the saved goal; Goals, the Nutrition tiles, rings and chart all read them from one place.
  setTargetOverrides(recommendedIntake?.nutrients);

  return (
    <IntakeContext.Provider value={{ recommendedIntake, setRecommendedIntake, intakeLoaded }}>
      {children}
    </IntakeContext.Provider>
  );
}

export function useIntake() {
  return useContext(IntakeContext);
}
