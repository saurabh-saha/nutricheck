import { Download, X, Share } from "lucide-react";
import { useInstall } from "../hooks/useInstall";

/** Small card on Home: shown after the second visit day, never again once dismissed or installed. */
export default function InstallCard() {
  const { offer, install, dismiss } = useInstall("home");
  if (offer === "none") return null;
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-gray-100 px-3 py-2 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-200" data-testid="install-card">
      {offer === "ios" ? <Share size={18} className="shrink-0" aria-hidden /> : <Download size={18} className="shrink-0" aria-hidden />}
      <p className="flex-1">{offer === "ios" ? "Install NutriCheck: tap Share, then Add to Home Screen." : "Install NutriCheck on your phone for one-tap access."}</p>
      {offer === "prompt" && <button type="button" onClick={install} className="min-h-11 shrink-0 rounded-full bg-blue-600 px-4 font-medium text-white hover:bg-blue-700">Install app</button>}
      <button type="button" onClick={dismiss} aria-label="Dismiss" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700"><X size={16} aria-hidden /></button>
    </div>
  );
}
