# First-run welcome

`src/components/FirstRunGate.jsx` is mounted once in `src/App.jsx`, so a new visitor sees the welcome on whichever page they open first (not on Terms or Admin). The steps are in `src/components/Onboarding.jsx`; who sees it is decided by the pure `decideFirstRun()` in `src/utils/firstRun.js` (tests: `tests/firstRun.test.js`).

Steps: goal, body, activity, daily target, then **Your other targets** (water from the weight, mind minutes, no workout plan yet) with **Looks good**, **Log your first meal** and a link to Goals. Safety rules unchanged: age 13+, confirm for unusual values, under-18 and low-BMI notes.

Who sees it:

| Situation | Welcome |
|---|---|
| New device, signed out | yes |
| Signed in, account has a saved profile | never (its profile is copied to the device) |
| Signed in, new account (no profile) | yes, once |
| Set up as a guest, then signed in with a new account | no; the device's profile is saved to the account |
| Skipped as a guest, then a new account signs in | yes, once |
| Skipped while signed in | not again for that account |
| Account unreachable (offline) | no (never risk overwriting a real profile) |
| After logout (the device is cleared) | yes, for the next person |

**Skip** stores no made-up profile. Home then shows a "Set your goals" nudge (its button reopens the welcome) and labels the default targets as defaults ("Default 2 L · set yours", "No daily goal yet") instead of presenting them as the person's goals. The flag values and the logout cleanup are in `docs/device-data.md`.
