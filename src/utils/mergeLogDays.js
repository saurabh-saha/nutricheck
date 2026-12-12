// Per-day logs (water drinks, meditation sessions) from this device and from the account -> one map.
// Pure. `normalize` is the module's own normalizeDay (it rebuilds the day's total from its logs).
//
// unionLocal true  (the device holds guest/offline logs the account has not seen): both days' logs are kept, joined by log id.
//                  Running it twice gives the same result, so an interrupted sign-in can never double anything.
// unionLocal false (the device already merged into this account): the account is the truth, so a drink deleted on another
//                  device is not brought back by a stale copy here.
// -> { merged, changed }  changed = dates whose merged day differs from the account's (these must be written up).
export function mergeLogDays(local, remote, normalize, { unionLocal = true } = {}) {
  const merged = { ...(unionLocal ? local : {}), ...remote };
  const changed = [];
  if (unionLocal) {
    for (const [date, day] of Object.entries(local)) {
      const logs = day?.logs || [];
      if (!logs.length) continue;
      const theirs = remote[date];
      if (!theirs) { changed.push(date); continue; }
      const have = new Set((theirs.logs || []).map((l) => l.id));
      const extra = logs.filter((l) => !have.has(l.id));
      if (!extra.length) continue;
      merged[date] = normalize({ logs: [...theirs.logs, ...extra] });
      changed.push(date);
    }
  }
  return { merged, changed };
}
