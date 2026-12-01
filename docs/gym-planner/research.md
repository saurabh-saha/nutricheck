# Gym planner: research and the rules we take from it

The AI Gym Planner is sold, so every plan it shows must pass the rules below. The rules live in code in
`src/utils/planRules.js` (`checkPlan`), and `tests/planRules.test.js` runs them over every answer a
person can give. This page says where each rule comes from.

## What the research says

| Topic | Finding | Source |
|---|---|---|
| Weekly volume | More weekly sets give more muscle growth (graded dose-response). The original meta-analysis grouped <5, 5–9 and 10+ sets per muscle a week; 10+ grew most. | Schoenfeld, Ogborn & Krieger 2017, *J Sports Sci* ([PDF](https://researchgate.net/profile/Brad-Schoenfeld/publication/305455324_Dose-response_relationship_between_weekly_resistance_training_volume_and_increases_in_muscle_mass_A_systematic_review_and_meta-analysis/links/59dc0269458515e9ab4527d6/Dose-response-relationship-between-weekly-resistance-training-volume-and-increases-in-muscle-mass-A-systematic-review-and-meta-analysis.pdf)) |
| Upper range | 12–20 weekly sets per muscle suggested as a good standard for trained young men. | Baz-Valle et al. 2022 ([PMC8884877](https://pmc.ncbi.nlm.nih.gov/articles/PMC8884877)) |
| Frequency | Twice a week beats once a week when volume isn't equated; with volume equated, frequency matters little. So spread volume over the week, but the total is what counts. | Schoenfeld et al. 2016 ([PubMed 27102172](https://pubmed.ncbi.nlm.nih.gov/27102172/)); Schoenfeld, Grgic & Krieger 2019 ([PubMed 30558493](https://www.pubmed.gov/30558493/)) |
| Per-session ceiling | Diminishing returns past roughly 11 sets for one muscle in one session (preprint, sparse data at high volumes). | Remmert et al. preprint ([SportRxiv 537](https://sportrxiv.org/index.php/server/preprint/view/537)) |
| Days by experience | ACSM: about 2–3 sessions a week for novices, 3–4 intermediate, 4–5 advanced. Multi-joint lifts first. Novices: 8–12 RM loads. | ACSM position stand 2009 ([PubMed 19204579](https://pubmed.ncbi.nlm.nih.gov/19204579/)) |
| Sets for novices | Novices gain about as much from fewer sets; hypertrophy improves with higher volumes (≥10 sets a week). | ACSM 2009 and its update ([PMC12965823](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823)) |
| Rest between sessions | At least 48 hours before training the same muscle group again; different muscles on back-to-back days is fine. | ACSM 2014 guidance via Swain et al. ([summary](https://pressbooks.umn.edu/sleepeatandexercise/?p=158), [ExRx guidelines](https://exrx.net/WeightTraining/Guidelines.html)) |
| Adding weight | Increase the load 2–10% once you can do 1–2 reps beyond the target; double progression (top reps on every set, then add weight). | ACSM 2009 ([PubMed 19204579](https://pubmed.ncbi.nlm.nih.gov/19204579/)); [ExRx](https://exrx.net/WeightTraining/Guidelines.html) |
| Deloads | Coaches plan regular lighter periods to shed fatigue, mostly by cutting volume while keeping load close. Typical: about a week, every 4–8 weeks. | Bell et al. 2023, Delphi consensus, *Sports Med Open* ([PMC10511399](https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/)) |
| Volume vs strength | More sets grew more muscle but strength was similar (1, 3, 5 sets per exercise). | Schoenfeld et al. 2018 ([PubMed 30153194](https://pubmed.ncbi.nlm.nih.gov/30153194/)) |

Caveat: these are averages from mostly young, healthy adults. The planner is general guidance, not medical advice.

## The rules (codes match `checkPlan`)

| Code | Rule | Why |
|---|---|---|
| `DAYS` | The plan has exactly as many workouts as days chosen. | A sold plan must match what was asked. |
| `DAYS_ALLOWED` | 2–4 days for "Just starting", 2–5 for "Some months", 2–6 for "Regular lifter". 1 and 7 are not offered. | ACSM frequency by experience (+1 day of headroom). 1 day can't reach a useful weekly volume; 7 leaves no rest day. |
| `DAY_EXERCISES` | 4 up to the chosen most a day (4, 5 or 6). With 4 a day, at most 16 sets a day. | The person picks how long a workout can be. |
| `EXERCISE_SETS` | 2–4 sets per exercise. | Novices do well on few sets; more than 4 of one exercise adds little. |
| `DAY_SETS` | 10–20 working sets a day. | About 45–75 minutes with rests. |
| `MUSCLE_DAY_SETS` | At most 10 sets for one muscle in one day (quads, hamstrings, calves, glutes, chest, back, delts, biceps, triceps). | Per-session ceiling (~11 sets). |
| `WEEK_SETS` | Each body part lands in its weekly range for the level and focus (table below). | Dose-response; 10+ for growth, less to maintain. |
| `FOCUS` | Body parts in the focus average at least 25% more weekly sets than the rest. | What "Grow upper body" promises; a plan where legs out-train the chest isn't an upper-body plan. |
| `FREQUENCY` | With 3+ days, every focus body part is trained on at least 2 days. | Twice a week beats once a week unless volume is equated (Schoenfeld 2016). |
| `LEGS_COVERAGE` | Legs have a knee exercise (squat, leg press, lunge...) and a hamstring exercise (RDL or leg curl). | Quads and hamstrings are different muscles. |
| `BACK_COVERAGE` | Back has a vertical pull (pulldown, pull-up) and a row. | Lats and upper back. |
| `SHOULDER_COVERAGE` | With 6+ shoulder sets, a lateral raise is in. | Presses barely train the side delts. |
| `BALANCE` | Back sets ≥ chest sets − 2. | Push/pull balance for the shoulders. |
| `REPEAT_DAY` | No exercise twice in a day. | |
| `ORDER` | Big multi-joint lifts come before single-joint (isolation) moves in a day. | ACSM: multi-joint exercises first, while you're fresh. |
| `VARIANT_WEEK` | One version of a movement a week (e.g. not both reverse pec deck and rear delt fly; not both hip thrust and hip thrust machine). The same exercise on two days is fine. | No redundant picks. |
| `REST` | No muscle trained hard (3+ sets) on back-to-back days of the week (Sun to Mon counts). Core and calves excepted. | ACSM: 48 hours. |
| `CORE` | With 5+ exercises a day: a core exercise on 2 days (4+ days a week) or 1 day (2-3 days). | A complete plan trains the trunk too. |
| `CALVES` | With 5+ exercises a day and 3+ days: calf raises once a week when legs are trained. | Squats and presses barely train calves. |
| `WEIGHTS` | Every lift has a starting weight (from the log, or estimated). | A plan you can start today. |
| `NAMES` | A day is named for what it trains ("Chest & arms", "Full body"); never "Core" or a part it doesn't train. | Honest labels. |

### Weekly sets per body part

Direct working sets. Legs and arms hold several muscles, so their ceiling is 1.5×.

| Level | Balanced | Focus parts | Other parts |
|---|---|---|---|
| Just starting | 6–14 | 8–16 | 4–12 |
| Some months | 8–16 | 10–18 | 6–14 |
| Regular lifter | 10–18 | 10–20 | 6–14 |

With 2 days a week the floors drop to 3 (focus parts 6): two sessions can't hold more without breaking the day limits.

## The week, weights and progression

- **Weekdays:** 2 days Mon/Thu, 3 Mon/Wed/Fri, 4 Mon/Tue/Thu/Fri, 5 Mon/Tue/Wed/Fri/Sat, 6 Mon–Sat. Workouts are put in
  the order that keeps every muscle 48 hours apart (`REST`).
- **Starting weights:** from the log; for parts with no log, a deliberately light share of body weight by level
  (e.g. chest press 0.35×/0.5×/0.7× body weight for new/some/regular; women ~60% upper, ~75% lower). Week 1 is for
  finding the weight you can lift for every rep with 2–3 to spare. Arm cable and bar moves scale from the dumbbell curl.
- **4-week block:** weeks 1–3 build (top reps on every set → add 2.5 kg upper / 5 kg lower), week 4 is lighter:
  same workouts, about half the sets, ~10% lighter (`deloadPlan`). The block starts the day the plan is saved.

## Exercises a day, and answers we grey out

The person picks at most 4, 5 or 6 exercises a day. Fewer exercises means less room, and some answer sets
then can't hold the weekly sets the rules ask for. Those buttons are greyed out (`planPossible`) and changing
one answer moves the others to the closest set that works (`nearestPossible`). 21 of 108 are greyed out, 20 of
them with 4 or 5 a day. Examples:

- 2 days, 5 a day, grow upper body: chest, back, shoulders and arms each need 2 exercises to reach 6+ sets,
  plus a knee and a hamstring exercise and a glute exercise: 11 exercises, 10 slots.
- 3 days, 4 a day, regular lifter, balanced: 10+ sets for six body parts is 60 sets; 3 days of 16 is 48.
- 3 days, 6 a day, regular lifter, balanced: 60 sets plus core don't fit in 3 days of 20. ACSM puts experienced
  lifters at 4–5 days anyway.

## How a plan is made

1. The AI writes a plan from the answers and the person's logged weights.
2. `reviewPlan` repairs what it can: names, hamstring/lateral coverage, day and muscle caps, variants, volume.
3. `checkPlan` runs every rule. If anything still fails, the person gets our own plan for the same answers
   (`templatePlan`), which passes every rule for every allowed answer (tested).
