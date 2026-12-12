// Firestore never rejects a write while the device is offline: it queues it and the promise stays pending.
// Wrap a write in this so the person sees an error after `ms` instead of a spinner or a switch that lies.
export const WRITE_TIMEOUT_MS = 10_000;

export function withTimeout(promise, ms = WRITE_TIMEOUT_MS) {
  let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), ms); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
