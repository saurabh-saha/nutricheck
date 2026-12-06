// Several widgets on Home ask for the same data at the same moment (the profile, the exercise log, the water days...).
// shareInflight makes them share ONE request: callers that arrive while it runs get the same promise; once it settles
// the next call asks again (so a save followed by a read is never served old data). `keyOf` splits the sharing per
// person (the signed-in user's id, or "guest"), so a login in the middle of a request never hands one user another's data.

/** Wrap an async function so concurrent calls with the same key share one in-flight promise. */
export function shareInflight(fn, keyOf = () => "") {
  const running = new Map();
  return (...args) => {
    const key = `${keyOf()}|${JSON.stringify(args)}`;
    if (!running.has(key)) {
      const p = Promise.resolve(fn(...args)).finally(() => running.delete(key));
      running.set(key, p);
    }
    return running.get(key);
  };
}
