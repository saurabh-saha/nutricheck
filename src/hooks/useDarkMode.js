import { useCallback, useEffect, useState } from "react";
import { safeSetItem } from "../utils/safeStorage.js";
import { THEME_KEY, readInitialIsDark } from "../utils/theme.js";

// First visit: follows the device (dark when it does not say). Only a choice made in Settings is saved, so the default keeps following the device.
export default function useDarkMode() {
  const [isDark, setIsDark] = useState(() => readInitialIsDark());

  useEffect(() => { document.documentElement.classList.toggle("dark", isDark); }, [isDark]);

  const toggle = useCallback(() => setIsDark((d) => {
    try { safeSetItem(THEME_KEY, d ? "light" : "dark"); } catch { /* private mode */ }
    return !d;
  }), []);
  return { isDark, toggle };
}
