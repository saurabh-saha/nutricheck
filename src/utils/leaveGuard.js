// Leaving a page with unsaved changes: which clicks on a link would leave it.

/** True when clicking this anchor would take the person to another page of the app (not a #hash on this page, a new tab or another site). */
export function leavesPage(anchor, here = globalThis.location) {
  if (!anchor || !anchor.href) return false;
  if (anchor.target && anchor.target !== "_self") return false;
  if (anchor.hasAttribute?.("download")) return false;
  let url;
  try { url = new URL(anchor.href, here.href); } catch { return false; }
  if (url.origin !== here.origin) return false;
  return url.pathname !== here.pathname || url.search !== here.search;
}
