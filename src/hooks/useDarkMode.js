import { useCallback, useEffect, useState } from "react";
import { safeSetItem } from "../utils/safeStorage.js";

const KEY = "nutricheck-theme";

// Dark is the default; a choice made in Settings is remembered on this device.
const read = () => { try { return localStorage.getItem(KEY) !== "light"; } catch { return true; } };

export default function useDarkMode() {
  const [isDark, setIsDark] = useState(read);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    try { safeSetItem(KEY, isDark ? "dark" : "light"); } catch { /* private mode */ }
  }, [isDark]);

  const toggle = useCallback(() => setIsDark((d) => !d), []);
  return { isDark, toggle };
}
