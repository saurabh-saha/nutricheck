import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import { useEffect, useRef } from "react";
import Logo from "./Logo";

const firstName = (name) => (name || "").split(/[\s@]/)[0];

/**
 * Shown right after Google sign-in. A new account is welcomed to NutriCheck, a returning one is welcomed back by first name.
 * `isNew` comes from the login; Esc, the backdrop and the button all close it, and it closes by itself after a couple of seconds.
 */
export const AUTO_CLOSE_MS = 2200;

export default function WelcomeModal({ name, isNew = false, show, onClose }) {
  const buttonRef = useRef(null);
  const who = firstName(name);
  // The parent passes a new onClose every render; keep the latest without restarting the effect (and the confetti).
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });

  useEffect(() => {
    if (!show) return;
    // Confetti is decoration: skip it for people who ask for less motion.
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      confetti({ particleCount: 150, spread: 100, origin: { y: 0.6 }, disableForReducedMotion: true });
    }
    buttonRef.current?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") closeRef.current(); };
    window.addEventListener("keydown", onKey);
    const timer = setTimeout(() => closeRef.current(), AUTO_CLOSE_MS);
    return () => { clearTimeout(timer); document.body.style.overflow = ""; window.removeEventListener("keydown", onKey); };
  }, [show]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="welcome-title"
            onClick={(e) => e.stopPropagation()}
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0.8 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl dark:bg-gray-800"
          >
            <Logo size={56} className="mx-auto mb-3" />
            <h2 id="welcome-title" className="text-2xl font-bold">
              {isNew ? "Welcome to NutriCheck" : "Welcome back"}{who ? `, ${who}` : ""}!
            </h2>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
              {isNew ? "Your food, workouts and habits are now saved to your account." : "Your log is synced and ready."}
            </p>
            <button
              ref={buttonRef}
              type="button"
              onClick={onClose}
              className="mt-6 min-h-11 w-full rounded-2xl bg-blue-600 px-6 py-2.5 text-base font-semibold text-white hover:bg-blue-700 active:scale-[0.98]"
            >
              Continue
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
