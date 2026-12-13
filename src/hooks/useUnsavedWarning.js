import { useEffect } from "react";
import { leavesPage } from "../utils/leaveGuard";

const MESSAGE = "You have changes that aren't saved. Leave without saving them?";

/** While `dirty`, ask before a link (the tab bar, the header) or closing the tab throws the changes away. */
export function useUnsavedWarning(dirty, message = MESSAGE) {
  useEffect(() => {
    if (!dirty) return;
    // Capture phase on the document: runs before the router handles the click.
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.("a[href]");
      if (!leavesPage(a)) return;
      if (!window.confirm(message)) { e.preventDefault(); e.stopPropagation(); }
    };
    const onUnload = (e) => { e.preventDefault(); e.returnValue = ""; };
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onUnload);
    return () => { document.removeEventListener("click", onClick, true); window.removeEventListener("beforeunload", onUnload); };
  }, [dirty, message]);
}
