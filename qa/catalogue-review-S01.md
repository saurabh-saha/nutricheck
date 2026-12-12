# Catalogue review, sprint S01

Branch `claude/qa-catalogue-review-cc0910` (off `chore/qa-sprint-team`). No scenario was run and no app code changed.

## Totals

481 scenarios: 477 active, 4 retired. 116 added (83 from the review, 33 from the 2026-12-12 run), 143 reviewed. Active by priority: P0 31, P1 174, P2 191, P3 81.

Branch also merges `sprint/S01` (adds `qa/runs/2026-12-12.md`, untouched). The Result and Status of the original 222 scenarios are unchanged.

| Area | Active | Added |
|---|---|---|
| food 7, mind 10, health 15, settings 6, admin 6 | unchanged | 0 |
| home | 22 | 3 (HOME-020..022, from run) |
| nutrition | 65 | 3 (NUT-056..058) + 7 from run (NUT-059..065) |
| body | 37 | 4 (BODY-029..032) + 5 from run (BODY-033..037) |
| hydration | 17 | 1 from run (HYD-017) |
| goals | 22 | 5 from run (GOAL-018..022) |
| history | 20 | 3 from run (HIST-018..020) |
| profile | 12 | 3 from run (PROF-010..012) |
| auth | 10 | 2 from run (AUTH-009..010) |
| pwa | 10 | 1 from run (PWA-010) |
| persona | 27 | 4 (PER-024..027) |
| ease | 18 | 3 (EASE-017..019) |
| growth | 28 | 5 (GRO-026..030) |
| science | 65 | 12 (SCI-055..066) |
| perf | 17 | 4 (PERF-014..017) |
| market | 14 | 2 (MKT-013..014) |
| data (new) | 14 | 13 + DATA-014 from run |
| a11y (new) | 10 | 10 |
| sec (new) | 13 | 13 |
| inp (new) | 12 | 10 + INP-011..012 from run |

`areas` in `qa/config.yml` now includes data, a11y, sec, inp.

## Scenarios that came from the 2026-12-12 run (F-001..F-038)

Each has "Origin: S01 run 2026-12-12, F-0xx" in its Source line and checks the neighbours of the failure, not only the screen that failed.

| New scenario | Failure pattern | Findings |
|---|---|---|
| NUT-059, INP-011 | double tap logs twice, on every Add/Save button | F-012, F-023, F-027 |
| NUT-060, NUT-061, HIST-018 | rename never looked up; failure paths; favourites and recent | F-007, F-035, F-016 |
| NUT-062, NUT-063 | late dropdown steals the tap; 375 px, 768 px, 1024 px; FAB overlap | F-018, F-008 |
| NUT-064 | AI failures that end in silence (photo, odd answer, 429 on multi-food) | F-009, F-010 |
| NUT-065, HYD-017 | labels, steppers, litre rounding | F-013, F-017, F-022, F-025 |
| PROF-010, GOAL-022 | 500 kg and other impossible body values | F-037 |
| GOAL-019, GOAL-020 | calories and carbs differ between onboarding and Goals; saved target not shown again | F-006, F-030, F-032 |
| PROF-011, PROF-012 | weight change silently switches the goal | F-036 |
| BODY-033, BODY-034, DATA-014, INP-012 | future-day logging; backdated entries change today | F-020, F-021, F-024, F-028 |
| BODY-035, BODY-036, BODY-037 | Home vs Body set counts; AI match vs create; cardio needs the AI | F-019, notes on TC-BODY-022/023, TC-HIST-012 |
| GOAL-018, GOAL-021, HIST-020 | unsaved changes lost; snooze length; zero amount deletes | F-031, F-005, F-034 |
| HOME-020, HOME-021, HOME-022 | Skip state; field messages; campaign link used once | F-002, F-001, F-003 |
| HIST-019 | Hindi and typo search | F-033, F-011 |
| AUTH-009, AUTH-010, PWA-010 | guest banners; account menu; unknown addresses | F-026, F-029, F-038, F-039 |

Midnight rollover (F-004, F-015) is already covered by DATA-005; it was not duplicated.

## Blocked scenarios re-checked (46)

34 are blocked only for want of a test account (signed in or admin) and are correctly specified: each has an Account or a signed-in precondition (NUT-053 and AUTH-003 were missing it and were fixed). The other 12 were fixed so they can run:

- NUT-008, NUT-009, NUT-017: AI quota. Now say "run first, before the 15 lookups are used"; NUT-009 gives a command to make the 12 MB file; NUT-017 was wrongly built (a text with "and" is sent as a multi-food line), so it now has two texts and a step for the multi-food case.
- NUT-045: now says how to get a limit of 2 (`GEMINI_DAILY_LIMIT_ANON=2 npx netlify dev`) and not to use the shared site.
- NUT-050, HLTH-007, HLTH-008: the QA site lacks `kind: "estimate"`, `health-parse` and `supplement-options`. The preconditions now say to run against `netlify dev` or a current deploy, and that a 404 means "not met", not a pass.
- BODY-011: needs a training day today and a Sunday; now says so and how to get them.
- BODY-014: was out of date (beginners are offered only 2-4 days, no greyed option); rewritten to check that no impossible plan can be built.
- PWA-001, PWA-002: now give `npx vite preview --port 4174 --strictPort` (the project's `launch.json` has no preview entry; add one if the CTO wants the browser pane to start it).
- PWA-008: marked device only.

Specs that the run suggests are doubtful, not changed (they are failures, so their Result is the runner's): TC-NUT-026 expects More to reach 3 pieces (the step is 0.5), TC-NUT-030 expects delete on Nutrition (marked assumed), TC-HOME-006 expects "done" (marked assumed), TC-NUT-035 expects a separate Favourites group, TC-HIST-003 and TC-NUT-006 pass with 0.5 steps. A decision on the step size and on delete-from-Nutrition settles four of these; NUT-065 and BODY-036 are written so the answer is recorded.

## What changed

- **Rewritten in full:** all 23 PER and 16 EASE scenarios (vague steps made concrete, expectations made checkable, Account lines added; EASE-016 narrowed to meditation).
- **SCI-001..006** food tables: per-gram or per-ml, ranges plus a "Basis" column; SCI-023, 031, 032, 050, 051 rewritten.
- **Patched:** about 45 SCI, 9 GRO, PERF-001..012, all MKT steps, MKT-009.
- **Retired as duplicates (IDs kept):** GRO-025 (PWA-006), GRO-012 (PER-002, HOME-005), EASE-015 (PER-001), SCI-020 (HYD-002, HYD-016).
- Several worked numbers were wrong and were recomputed (SCI-012, 013, 014, 017).
- Perf preamble has a measured baseline; science preamble has a verification status.
- Review log row 3 added; Summary table regenerated.

## Verified by calculation (ran the app's own code)

- BMR (Mifflin-St Jeor): female 1451.5, male 1748.75. Maintenance 1995.8 (female) and 2098.5 / 2404.5 / 2710.6 / 3016.6 / 3322.6 (male, five factors).
- Plan at 1.55 for a 5 kg loss: 2436 / 2161 / 1886 kcal over 20 / 10 / 7 weeks. Floors: 1214 (23 wk), 1500 (19 wk), 1200 (72 wk).
- Water 70 kg: 2500 ml; 1250 ml shows "1.3 L". Carb targets 248 / 188 / 351.
- Epley(100, 5) = 116.67 (Brzycki 112.5). Burn: run 308, walk 105, steps 196, skipping 132, swim 170, bench 14 / 10 / 15.

## Verified against sources

- Compendium of Physical Activities, 2011 and 2024 editions (the 2024 update changed 176 values), read from the PDFs.
- ACSM 2009 resistance-training position stand (sfu.ca/~ryand/kin343/ACSMresistance.pdf); ACSM 2026 overview (PMC12965823): no rest-period advice. Schoenfeld 2016 and 2017 volume reviews. Bell 2023 deload Delphi (PMC10511399).
- WHO 2020 activity guidelines (PMC7719906); Paluch 2022 steps meta-analysis (PMC9289978); EFSA water (PMC6315424).
- IFCT 2017 raw-ingredient values, read from the community transcription (github nodef/ifct2017), not the official PDF.
- Findings: no primary dish-level calorie source exists, so dish ranges are marked "est." and widened (naan 210-325, butter chicken 200-420, curd 50-80, milk 130-200, chicken biryani 400-700). 48 h recovery and the 1200/1500 floors are conventions; push:pull has no numeric evidence.

## Still unverified (flagged in the scenarios)

Official IFCT and ICMR-NIN PDFs; dish-level calories; ICMR iron, B12, saturated fat, fluid advice and the vitamin D upper limit; all lab ranges except WHO haemoglobin cut-offs; origin of the 35 ml/kg water heuristic; Harris-Benedict factors; Epley 1985 manual; Hall 2008/2011 full texts; any per-set resistance kcal figure; WebKit ITP 7-day policy (recalled); CDSCO and DPDP primary texts.

## Performance baseline (`npm run build`, Vite 7.0.6, commit 430d50f)

- Entry JS 1,644.12 kB (470.05 kB gzip), no lazy routes. CSS 73.70 kB (12.78 kB gzip). index.html 3.87 kB.
- PWA precache 8 entries, 1,686.97 KiB. `pwa-icon-512.png` 241 kB (also the og:image); `minerals.jpg` 162 kB.
- 121 calorie pages generated, 0 skipped; 122 redirect rules; sitemap 14.4 kB; `/calories/roti` 9.56 kB.
- Live timings are marked "measure in run".

## App findings recorded in new scenarios (not fixed)

Parser defects; katori mapped to a 250 ml bowl; plan start date uses the UTC day; non-atomic quota counter (`bump`); Logout rendered as a `<li>`; no account deletion or data export; dark theme default; DPDP: under-18s are children but minimum age is 13; walking at 100 steps/min uses 3.8 MET; `docs/gym-planner/research.md` says 2-4 sets while code enforces 3-4.

## Suggested cuts if time is short

Overlap: GRO-017 with SET-005/006; PER-009 with EASE-009; EASE-006; the MKT review scenarios (judgement, low repeat value). Lowest value among additions: the P3 items in inp and a11y.

## Known leftovers

NUT-041/042/043 carry status "skipped" (pre-existing, not a standard status). Left as is.
