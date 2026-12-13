import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuthState } from "react-firebase-hooks/auth";
import { useDarkModeContext } from "../context/DarkModeContext";
import { Switch } from "../components/ui/switch";
import Layout from '../components/Layout'
import { Skeleton } from "../components/ui/skeleton";
import { auth } from "../utils/firebaseConfig";
import { amIAdmin } from "../utils/videos";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../components/ui/dialog";
import { downloadMyData, downloadMySummary, deleteMyAccount } from "../utils/accountDataFirebase";
import { ROUTES } from "../routes";
import { useInstall } from "../hooks/useInstall";
import { clearGoalScores } from "../utils/goalScoreStore";
import { getReminderSettings, setEmailReminders, loginWithGoogle } from "../utils/firebaseLogin";

export default function Settings() {
  const { isDark, toggle } = useDarkModeContext();
  const [user, authLoading] = useAuthState(auth);
  const [emailReminders, setEmailRemindersState] = useState(null);
  const [error, setError] = useState("");
  const installer = useInstall("settings");
  const [busy, setBusy] = useState(null); // "export" | "delete"
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [dataMsg, setDataMsg] = useState("");
  const exportMine = async (full = false) => {
    setBusy("export"); setDataMsg("");
    try { await (full ? downloadMyData() : downloadMySummary()); setDataMsg(full ? "Your data was downloaded as a file." : "Your summary was downloaded as a PDF."); }
    catch (err) { console.error(err); setDataMsg(full ? "Couldn't prepare your data. Please try again." : "Couldn't prepare your summary. You can still download everything as a file."); }
    setBusy(null);
  };
  const clearGoals = async () => {
    if (!window.confirm("Clear your goal history? The daily scores on this device and in your account are removed. Your goals and logs are not touched.")) return;
    setBusy("goals"); setDataMsg("");
    try { await clearGoalScores(); setDataMsg("Your goal history was cleared."); } catch (err) { console.error(err); setDataMsg("Couldn't clear your goal history. Please try again."); }
    setBusy(null);
  };
  const deleteMine = async () => {
    setBusy("delete"); setDataMsg("");
    try { await deleteMyAccount(); window.location.replace(ROUTES.home); return; }
    catch (err) { setConfirmDelete(false); setDataMsg(err.message); }
    setBusy(null);
  };
  const [admin, setAdmin] = useState(false); // the test email is for admins only (the server checks too)
  useEffect(() => { if (!user) { setAdmin(false); return; } amIAdmin().then(setAdmin); }, [user]);

  useEffect(() => {
    if (!user) { setEmailRemindersState(null); return; }
    getReminderSettings()
      .then((s) => setEmailRemindersState(s?.email ?? true))
      .catch((err) => { console.error(err); setError("Couldn't load reminder settings."); });
  }, [user]);

  const handleReminderToggle = async (enabled) => {
    const previous = emailReminders;
    setEmailRemindersState(enabled);
    try {
      await setEmailReminders(enabled);
      setError("");
    } catch (err) {
      console.error(err);
      setEmailRemindersState(previous);
      setError("Couldn't save that setting. Please try again.");
    }
  };

  return (
    <Layout>
        <div className="space-y-2 pb-8">
            <h1 className="text-2xl font-bold mb-6 text-gray-800 dark:text-gray-100">Settings</h1>

            <div className="bg-white dark:bg-gray-800 rounded shadow border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700">
                <div className="flex justify-between items-center p-4">
                    <span className="text-sm text-gray-700 dark:text-gray-300">Dark Mode</span>
                    <div className="flex items-center gap-2">
                        <span className="text-sm">{isDark ? "🌙" : "☀️"}</span>
                        <Switch checked={isDark} onCheckedChange={toggle} aria-label="Dark mode" />
                    </div>
                </div>

                <div className="flex justify-between items-center gap-4 p-4">
                    <div>
                        <div className="text-sm text-gray-700 dark:text-gray-300">Email reminders</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                            10:00 if you didn't log yesterday, 20:00 if you're well under your goal (India time).
                        </div>
                    </div>
                    {authLoading ? (
                        <Skeleton className="h-6 w-11 shrink-0 rounded-full" />
                    ) : user ? (
                        <Switch
                            checked={Boolean(emailReminders)}
                            disabled={emailReminders === null}
                            onCheckedChange={handleReminderToggle}
                            aria-label="Email reminders"
                        />
                    ) : (
                        <button onClick={() => loginWithGoogle()} className="shrink-0 text-sm px-3 py-1.5 rounded bg-blue-600 text-white">
                            Log in
                        </button>
                    )}
                </div>
            </div>
            {installer.offer !== "none" && (
                <div className="mt-6 flex items-center justify-between gap-3 rounded border border-gray-200 bg-white p-4 text-sm text-gray-700 shadow dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
                    <span>{installer.offer === "ios" ? "Install: tap Share, then Add to Home Screen." : "Install NutriCheck on this device"}</span>
                    {installer.offer === "prompt" && <button type="button" onClick={installer.install} className="min-h-11 shrink-0 rounded-lg bg-blue-600 px-4 text-white">Install app</button>}
                </div>
            )}
            <section aria-labelledby="your-data" className="mt-6 space-y-3 rounded border border-gray-200 bg-white p-4 shadow dark:border-gray-700 dark:bg-gray-800">
                <h2 id="your-data" className="text-sm font-semibold text-gray-900 dark:text-white">Your data</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">{user ? "Everything saved in your account and on this device." : "Everything saved on this device."}</p>
                <button type="button" onClick={() => exportMine(false)} disabled={busy !== null} className="flex min-h-11 w-full items-center justify-center rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-800 disabled:opacity-60 dark:border-gray-600 dark:text-gray-100">
                    {busy === "export" ? "Preparing…" : "Download my data"}
                </button>
                <button type="button" onClick={() => exportMine(true)} disabled={busy !== null} data-testid="download-json" className="-mt-1 inline-flex min-h-11 w-full items-center justify-center text-xs font-medium text-blue-700 underline underline-offset-2 disabled:opacity-50 dark:text-blue-300">
                    Download everything as a file (JSON)
                </button>
                <button type="button" onClick={clearGoals} disabled={busy !== null} data-testid="clear-goal-history" className="-mt-1 inline-flex min-h-11 w-full items-center justify-center text-xs font-medium text-blue-700 underline underline-offset-2 disabled:opacity-50 dark:text-blue-300">
                    Clear goal history
                </button>
                <button type="button" onClick={() => setConfirmDelete(true)} disabled={busy !== null} className="flex min-h-11 w-full items-center justify-center rounded-lg border border-red-300 px-4 text-sm font-medium text-red-700 disabled:opacity-60 dark:border-red-800 dark:text-red-300">
                    Delete my account and data
                </button>
                {dataMsg && <p role="status" className="text-sm text-gray-700 dark:text-gray-200">{dataMsg}</p>}
            </section>
            <Dialog open={confirmDelete} onOpenChange={(o) => !o && busy !== "delete" && setConfirmDelete(false)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete your account and data?</DialogTitle>
                        <DialogDescription>
                            {user
                                ? "This erases your profile and goals, every food, exercise, water, meditation and lab-report entry, your favourites and settings, and your NutriCheck login. It also clears this device. It cannot be undone."
                                : "This erases everything NutriCheck saved on this device: your goals and every food, exercise, water and meditation entry. It cannot be undone."}
                            {" "}Use "Download my data" first if you want a copy.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col gap-2 sm:flex-row-reverse">
                        <button type="button" onClick={deleteMine} disabled={busy === "delete"} className="min-h-11 rounded-lg bg-red-600 px-4 py-2 text-white disabled:opacity-60">{busy === "delete" ? "Deleting…" : "Delete everything"}</button>
                        <button type="button" onClick={() => setConfirmDelete(false)} disabled={busy === "delete"} className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 dark:border-gray-600">Keep my data</button>
                    </div>
                </DialogContent>
            </Dialog>
            {user && admin && (
                <Link to="/admin" className="mt-6 flex items-center justify-between rounded border border-gray-200 bg-white p-4 text-sm text-gray-700 shadow dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
                    Admin tools <span className="text-gray-400" aria-hidden>›</span>
                </Link>
            )}
            {error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
        </div>
    </Layout>
  );
}
