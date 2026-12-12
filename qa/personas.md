# NutriCheck personas

Use cases for the adoption pass: who uses the app, what they try to do, and what makes them quit.
A persona run follows the path below, writes down every point of friction (not only failures) and rates each one by how likely it is to make that person stop using the app.

Rating: **Quit** (they would leave or lose trust) · **Hurts** (annoying, they might stay) · **Minor** (polish).
Findings go on the sprint board with the label `adoption`, next to the bugs.

| # | Persona | Account | Sprint 1 |
|---|---|---|---|
| P1 | First-timer, weight loss | guest | yes |
| P2 | Day-2 to day-7 returner | guest | yes |
| P3 | Power user, 3 months in | signed in | yes |
| P4 | Gym-goer | guest | yes |
| P5 | Home cook / thali eater | guest | yes |
| P6 | Guest who switches to an account | guest, then signed in | yes |
| P7 | Patchy-network user | guest | yes |
| P8 | Health-conscious user | guest | later |
| P9 | Impatient / careless user | guest | later |
| P10 | Accessibility user | guest | later |

## P1 First-timer, weight loss
Phone-sized screen, never saw the app, wants to lose weight.
- Path: open the app, onboarding, set a goal, log a first meal, see the day total.
- Look for: time to the first logged meal (aim under 1 minute), onboarding length and skip, empty screens that say what to do next, nagging prompts, unclear wording.

## P2 Day-2 to day-7 returner
Used it yesterday, comes back a few days in a row.
- Path: reopen the app on a later day, log breakfast, check yesterday in History, check streaks and reminders.
- Look for: yesterday's data still there, today starts clean, a reason to come back, reminders that are useful and not noisy.

## P3 Power user, 3 months in
Hundreds of entries across food, workouts and water.
- Path: open History and goal charts, edit and delete old entries, change goals, switch units.
- Look for: slow screens, totals that disagree between pages, charts with a lot of data, edits that change only part of an entry.

## P4 Gym-goer
Follows the workout plan, logs sets between exercises.
- Path: open today's workout, log sets quickly, add a set, add an exercise that is not in the list, leave and come back mid-workout.
- Look for: taps needed per set, tap targets, a half-logged workout lost on leaving, rest and plan confusion.

## P5 Home cook / thali eater
Logs Indian home meals: "2 roti, dal, sabzi", "2 idli sambar", regional dishes.
- Path: search dishes in plain words, several foods in one line, change portions, repeat the same dish later.
- Look for: calories in a sane range for common dishes, the same dish giving the same answer twice, unclear portion units, long waits for a lookup.

## P6 Guest who switches to an account
Used the app as a guest for weeks, then logs in, maybe on a second device.
- Path: build up guest data, log in with the QA account, check food, workouts, water and goals on both sides.
- Look for: guest data merged, doubled or gone; settings and goals kept; what the user is told before anything is overwritten. A data-loss finding here is always **Quit**.

## P7 Patchy-network user
Slow or dropped connection, app installed to the home screen.
- Path: log food and workouts on a throttled or offline connection, reload, reconnect.
- Look for: what shows while waiting, an AI lookup that fails without losing what was typed, entries saved on the device never lost, the app opening offline.

## P8 Health-conscious user (diabetes, blood pressure)
Cares about specific nutrients and pastes lab results.
- Path: set nutrient targets, paste lab results, read the advice and goal cards.
- Look for: claims that sound like medical advice, clear consent and privacy wording, numbers that can be trusted.

## P9 Impatient / careless user
Double taps, backs out halfway, types odd values.
- Path: 0 kcal, 10,000 ml, empty fields, back button mid-form, rapid repeated taps, a past or future date.
- Look for: half-finished states, duplicate entries, silent failures, error messages that say what to do.

## P10 Accessibility user
Larger text, dark mode, screen reader.
- Path: the main flows with a larger browser text size, in dark mode, and with labelled controls.
- Look for: text that is cut off or unreadable, controls without a name, low contrast.
