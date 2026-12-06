import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuthState } from "react-firebase-hooks/auth";
import { ChevronRight, Loader2, Mail, ShieldAlert, Video } from "lucide-react";
import Layout from "../components/Layout";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { auth } from "../utils/firebaseConfig";
import { amIAdmin } from "../utils/videos";
import { sendTestReminder } from "../utils/firebaseLogin";

// Admin tools (the server checks the admin list too; this page only hides itself from everyone else).
export default function Admin() {
  const [user, authLoading] = useAuthState(auth);
  const [admin, setAdmin] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [test, setTest] = useState({ sending: false, message: "", failed: false, dryRun: null });

  useEffect(() => { if (!authLoading) (user ? amIAdmin() : Promise.resolve(false)).then(setAdmin); }, [user, authLoading]);

  const send = async () => {
    setConfirm(false);
    setTest({ sending: true, message: "", failed: false, dryRun: null });
    try {
      const { sentTo, dryRun } = await sendTestReminder();
      setTest({ sending: false, message: `Test email sent to ${sentTo}. Check your inbox (and spam).`, failed: false, dryRun });
    } catch (err) {
      setTest({ sending: false, message: err.message, failed: true, dryRun: null });
    }
  };

  if (authLoading || admin === null) return <Layout><p className="flex items-center gap-2 text-sm text-gray-500"><Loader2 size={16} className="animate-spin" /> Checking access…</p></Layout>;
  if (!admin) {
    return (
      <Layout>
        <div className="rounded-3xl bg-gray-50 p-5 text-sm dark:bg-gray-800/70">
          <p className="flex items-center gap-2 font-semibold"><ShieldAlert size={18} className="text-amber-600" /> Admins only</p>
          <p className="mt-1 text-gray-500 dark:text-gray-400">{user ? "This account isn't an admin." : "Log in with an admin account to use these tools."}</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-4 pb-8">
        <h1 className="text-2xl font-bold">Admin</h1>

        <Link to="/admin/videos" className="flex items-center gap-3 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-blue-500 text-white"><Video size={20} aria-hidden /></span>
          <span className="min-w-0 flex-1"><span className="block font-semibold">Exercise videos</span><span className="block text-xs text-gray-500 dark:text-gray-400">Upload, replace or delete the clip for each exercise</span></span>
          <ChevronRight size={20} className="text-gray-400" aria-hidden />
        </Link>

        <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label="Test reminder">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-amber-500 text-white"><Mail size={20} aria-hidden /></span>
            <span className="min-w-0 flex-1"><span className="block font-semibold">Test reminder</span><span className="block text-xs text-gray-500 dark:text-gray-400">Emails you the real reminder, built from your own log</span></span>
          </div>
          <button type="button" onClick={() => setConfirm(true)} disabled={test.sending}
            className="mt-3 h-11 w-full rounded-2xl bg-blue-600 font-semibold text-white active:scale-[0.98] disabled:opacity-60">
            {test.sending ? "Sending…" : "Send me a test reminder"}
          </button>
          {test.message && (
            <p role="status" className={`mt-3 text-sm ${test.failed ? "text-red-600 dark:text-red-400" : "text-green-700 dark:text-green-400"}`}>{test.message}</p>
          )}
          {test.dryRun && (
            <div className="mt-2 space-y-1 text-xs text-gray-600 dark:text-gray-400">
              <p className="font-medium">Dry run (nothing sent):</p>
              {["morning", "evening"].map((b) => (
                <p key={b}>{b === "morning" ? "10:00" : "20:00"} ({test.dryRun[b].day}): {test.dryRun[b].eligible} of {test.dryRun[b].users} users would get an email</p>
              ))}
            </div>
          )}
        </section>
      </div>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="max-w-xs rounded-2xl p-5">
          <DialogHeader><DialogTitle className="text-left text-lg">Send a test email?</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-700 dark:text-gray-200">This sends a real email to <b>{user?.email}</b>. You can send 3 a day.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirm(false)} className="h-11 rounded-xl bg-gray-100 font-semibold text-gray-800 active:scale-[0.98] dark:bg-gray-700 dark:text-gray-100">Cancel</button>
            <button type="button" onClick={send} className="h-11 rounded-xl bg-blue-600 font-semibold text-white active:scale-[0.98]">Send</button>
          </div>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
