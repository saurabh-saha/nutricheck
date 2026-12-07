import { useState } from "react";
import { Lock } from "lucide-react";
import Disclaimer from "./Disclaimer";

/** Shown before the first upload. Nothing is read or sent until the person agrees. */
export default function ConsentCard({ onAgree }) {
  const [busy, setBusy] = useState(false);
  return (
    <section className="space-y-3 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="flex items-center gap-2"><Lock size={18} className="text-emerald-600" aria-hidden /><h2 className="text-lg font-semibold">Before you add a report</h2></div>
      <ul className="list-disc space-y-1.5 pl-5 text-sm text-gray-700 dark:text-gray-300">
        <li>Lab results are sensitive health data. You choose what to add, and you can remove it any time.</li>
        <li>Nothing leaves your device until you press Save, except one thing you choose: if you press "Send to our AI", the text you pasted is sent to our AI model (Google Gemini) to read it. The function does not store it. Remove personal details first. No file is ever uploaded.</li>
        <li>The "Open ChatGPT" button copies a fixed prompt and opens ChatGPT (or Claude, or Gemini) in a new tab. Nothing about you is in that link. What you give that assistant is covered by your own settings and terms there. Remove your name, phone, address and patient ID from your report first.</li>
        <li>Only test names, values, units and ranges are saved, never patient details.</li>
        <li>You check and correct every value before anything is saved. When you save, results go to your account and only you can open them. They are not used for ads or analytics.</li>
        <li>Use it for your own results, or for someone who has said you may add theirs.</li>
        <li>You can delete all your health data from this page whenever you want.</li>
      </ul>
      <Disclaimer />
      <button type="button" disabled={busy} onClick={async () => { setBusy(true); try { await onAgree(); } finally { setBusy(false); } }}
        className="min-h-11 w-full rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white active:scale-[0.98] disabled:opacity-60">
        {busy ? "Saving…" : "I understand, continue"}
      </button>
    </section>
  );
}
