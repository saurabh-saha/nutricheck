// "Refresh" for the installed app, which has no reload button: look for a newer version, let it take over, then reload.
export async function refreshApp() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      // A version already waiting (rare: we skip waiting on install) is activated at once.
      reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
      await Promise.race([reg.update(), new Promise((r) => setTimeout(r, 4000))]);
      const next = reg.installing || reg.waiting;
      if (next && next.state !== 'activated') {
        // Give the new version a moment to install and take control, so the reload below already runs it.
        await new Promise((resolve) => {
          const done = () => { if (next.state === 'activated' || next.state === 'redundant') resolve(); };
          next.addEventListener('statechange', done);
          setTimeout(resolve, 4000);
        });
      }
    }
  } catch { /* offline or no service worker: a plain reload still works */ }
  window.location.reload();
}
