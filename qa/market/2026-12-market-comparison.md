# Market comparison · TC-MKT-001..014 · read 2026-12-13

Researcher: Claude (session `market-research`), branch `claude/market-research-0d3354`. Desk research only: public web pages, App Store / help-centre text, platform docs. No account created, no app installed or logged into, no app code changed. "As read" = read on 2026-12-13 unless a date is shown. Competitor facts are paraphrased from the cited page; where only a search snippet, a blog or a competitor's own comparison page was available the cell says so. **"n/v" = could not verify** (never guessed). Prices vary by storefront; INR shown only where a page showed INR.

NutriCheck facts come from reading this repo at commit `3881d34` (files named in each row), not from running the app. Behaviour claims about NutriCheck (speed, accuracy) are therefore *not* measured here; the 2026-12 run files in `qa/runs/` hold measurements.

---

## (a) One-page summary

**Where NutriCheck stands.** It is a free, no-ads, no-paywall PWA that already gives away things rivals paywall: AI food lookup from typed text *and photos*, favourites/recents, Indian units (katori, roti, bowl), lab-report paste with a food guide and doctor-question list, a research-checked AI gym planner, and ~120 sanity-checked public `/calories` pages. It lacks four things that every serious rival has: **account deletion, data export, voice entry and push reminders**; and it has a thin deterministic Indian food table (about 120 curated foods plus AI lookup on demand) against HealthifyMe's claimed 20,000+ Indian foods.

**Top gaps (ranked list in section d).**
1. Account deletion and data export (trust, DPDP Act; MFP, FatSecret, YAZIO, Hevy delete in-app; MFP/Hevy/JEFIT export). Build now.
2. A reviewed Indian food table (IFCT 2017, 528 foods, source shown) so common dishes give the same number every time. Build now (start with the top ~150).
3. Voice entry in Hindi/Hinglish (HealthifyMe's Ria, MFP Premium, Lose It!, Cronometer Gold). Build now on Android Chrome; iOS installed-PWA support is doubtful.
4. Gym basics: rest timer, personal-record badges, previous-session autofill (Hevy, Strong). Build now, small.
5. Web-push reminders instead of email only (WaterMinder, Waterllama, all big apps). Next sprint.

**What we do better (section c).** Free photo logging; lab-report to food guidance; guest mode with no sign-up wall; public calorie pages (HealthifyMe appeared to have only blog posts); a free, evidence-checked workout planner (Hevy's plan builder is Pro-only).

**What we cannot match as a PWA.** HealthKit / Health Connect sync, Apple Watch / Wear OS, home-screen widgets, notification action buttons on iOS. Needs a native wrapper (L); skip for now.

**Biggest limit of this research.** Several official sites (healthifyme.com, loseit.com, tarladalal.com, MFP help pages, YAZIO pro pages) blocked fetching, so HealthifyMe (the main India rival) is covered mostly from its App Store listing and a TechCrunch piece. See "Could not verify" under each table and in section f.

---

## (b) Comparison tables

Legend: ✔ has · ✘ lacks (verified or in-repo) · n/v could not verify · P = paid tier · F = free tier.
Source tags `[S1]`… are listed in section f.

### TC-MKT-001 · Food logging speed and options (P1, P2, P5)

| Feature | **NutriCheck** | HealthifyMe | MyFitnessPal | Cronometer | Lose It! | FatSecret | YAZIO |
|---|---|---|---|---|---|---|---|
| Typed search / natural text | ✔ AI lookup + known dishes (`DishInput.jsx`) | ✔ n/v detail | n/v | ✔ 1M+ foods [S10] | n/v | ✔ autocomplete [S6] | ✔ 4M+ foods [S14] |
| Several foods in one line | ✔ (`multiFood.js`) | ✔ via Ria, several meals at once [S2] | n/v | n/v | n/v | n/v | n/v |
| Photo recognition | ✔ free, up to 3 photos (`gemini.mjs`) | ✔ Snap [S1]; paywall n/v | **P** Meal Scan, mobile only [S8] | **P** Gold [S10] | Snap It: limited free tries (secondhand), unlimited in Premium [S12][S13] | ✔ listed [S6] | **P** (was free at launch) [S15] |
| Barcode | ✘ | n/v (blog says Basic: unverified) [S1] | **P** [S7] | ✔ free [S10] | ✔ listed; tier n/v [S12] | ✔ [S6] | ✔ listed; tier disputed [S14] |
| Voice | ✘ | ✔ [S1][S2] | **P** Voice Log [S7] | **P** Gold, also Siri [S10] | ✔ listed (limited free) [S12] | n/v | n/v |
| Recent / favourites | ✔ (`favorites.js`, `DishInput.jsx`) | n/v | n/v | **P** "Repeat Items" [S10] | n/v | n/v | n/v |
| Saved meals / copy yesterday | not found in this read of the code (only per-food favourites) | n/v | n/v | n/v | n/v | n/v | n/v |
| Restaurant dishes | AI estimate only | n/v | n/v | n/v | n/v | n/v | n/v |
| Indian units (katori, roti) | ✔ bowl/katori, piece, count words (`units.js`) | n/v | n/v | n/v | n/v | n/v | n/v |
| Sign-up needed to log | ✘ guest mode | n/v | n/v | n/v | n/v | n/v | n/v |

Reading: NutriCheck matches rivals on typed and photo input and is *cheaper* (free) on photo. The visible gaps are barcode (packaged foods) and voice. Rows marked n/v are standard features in this category but this pass did not confirm them on the competitors' own pages; do not cite them as verified.

### TC-MKT-002 · Indian food depth and accuracy (P5)

| Feature | **NutriCheck** | HealthifyMe | FatSecret India | MyFitnessPal | IFCT / specialists |
|---|---|---|---|---|---|
| Indian dish count | ~120 curated (`calorieFoods.js`); everything else is an AI estimate each time | App Store editors cite 20,000+ Indian foods [S1] | n/v | n/v | IFCT 2017: 528 key foods, 151 components, NIN, an app exists [S16]; NutriSense (community web app) claims 542 IFCT foods, offline [S17] (self-claim) |
| Regions (south, east, Gujarati, Bengali) | partly (group tags; not counted here) | n/v | n/v | n/v | IFCT is national; regional dish coverage n/v |
| Thali / combo handling | multi-food line, bowl/katori units | n/v | n/v | n/v | n/v |
| Homemade vs restaurant | "as eaten, home-style" in pages; no restaurant variant | n/v | n/v | n/v | n/v |
| User-editable foods | ✔ edit sheet (`FoodEditSheet.jsx`) | n/v | n/v | n/v | n/v |
| Source shown | `referenceFoods.json` cites USDA FDC ids; pages say IFCT/USDA ranges; AI-lookup results are labelled estimates | n/v | n/v | n/v | IFCT is the source |
| Same answer twice | not guaranteed for AI lookups (see QA SCI/PER scenarios) | n/v | n/v | n/v | static tables: yes |

Reading: this is the largest unknown on the competitor side (no rival page I could read states accuracy). NutriCheck's own weakness is certain: only about 120 foods have fixed, checked numbers.

### TC-MKT-003 · Voice and hands-free (P1, P2, P9)

| Feature | **NutriCheck** | HealthifyMe | MyFitnessPal | Cronometer | Lose It! | WaterMinder |
|---|---|---|---|---|---|---|
| Voice food log | ✘ (no `SpeechRecognition` in code) | ✔ [S1]; Ria live voice + camera, 50+ languages incl. 14 Indian, Hinglish mixed input (TechCrunch 2025-12-02) [S2] | **P** [S7] | **P** Gold, Siri [S10] | ✔ AI voice, limited free [S12] | Siri Shortcuts [S20] |
| Voice water | ✘ | n/v | n/v | n/v | n/v | via Siri [S20] |
| Home / lock-screen widget | ✘ (a PWA cannot, see MKT-004) | n/v | n/v | n/v | n/v | ✔ incl. interactive logging [S20] |
| Notification action ("+1 glass") | ✘ (reminders are email) | n/v | n/v | n/v | n/v | n/v |

PWA reality (platform docs): Web Speech `SpeechRecognition` is "limited availability" on MDN; caniuse shows partial support on Chrome Android and iOS Safari; one W3C-derived table says it is **not available in Home-Screen web apps on iOS** (secondary source, re-test); `hi-IN` recognition quality is **unverified**, test on real devices [S25]. iOS web push works for Home-Screen PWAs from iOS 16.4 but **action buttons are reported unsupported** (forum + OneSignal table, not an Apple statement) [S26]. Inference, not a verified fact: the phone keyboard's own mic button already works in any text box, so a cheap first step is a visible "tap the mic on your keyboard" hint (S effort).

### TC-MKT-004 · Health-platform and wearable sync (P3, P4)

| Feature | **NutriCheck** | HealthifyMe | Cronometer | FatSecret | Lose It! | Fittr | Hevy | JEFIT |
|---|---|---|---|---|---|---|---|---|
| Apple Health | ✘ | ✔ steps/workouts/sleep [S1] | ✔ (mobile) [S11] | ✔ [S6] | **P** [S12] | ✔ reads sleep, steps, HR, HRV, SpO2 [S5] | ✔ [S21] | ✔ [S23] |
| Health Connect (Android) | ✘ | n/v | ✔ (mobile) [S11] | n/v | n/v | n/v | ✔ [S21] | ✔ [S23] |
| Fitbit / Garmin / Whoop etc. | ✘ | via linked devices [S1] | ✔ many (Garmin, WHOOP, Oura, Dexcom…) [S11] | Fitbit exercise import [S6] | **P** Fitbit, Garmin, Google Fit [S12] | own HART band + SENSE scale [S5] | Garmin refused its API [S21] | n/v |
| Smart-scale weight | ✘ | n/v | Withings listed [S11] | n/v | n/v | own scale [S5] | n/v | n/v |
| Export of own data | ✘ | n/v | CSV (reports of 2025 say it went missing) [S11] | n/v | n/v | n/v | ✔ CSV [S21] | ✔ CSV [S23] |

PWA limits (verified from Android docs): Health Connect is an on-device Android SDK with no web or REST API; a web page cannot read it, so it needs a native app or wrapper [S27]. HealthKit: believed native-only, **not verified** (Apple page not fetched). Google Fit APIs are deprecated in 2026 (new sign-ups closed 2024-05-01), exact shutdown date n/v; the "Google Health API" (cloud, Google-account) might serve a web app, scopes and approval **not verified** [S27]. Conclusion: sync is a native-wrapper project (L), not a PWA feature. Manual steps/weight entry is the PWA-feasible substitute.

### TC-MKT-005 · Workout planning and logging (P4)

| Feature | **NutriCheck** | Hevy | Strong | JEFIT | Strava | Cult.fit | Fittr |
|---|---|---|---|---|---|---|---|
| Plan generator by level / days / focus | ✔ free AI planner, checked by `planRules.js` (ACSM / Schoenfeld sources in `docs/gym-planner/research.md`) | "Trainer" builds a plan from onboarding, **Pro** [S21]; free library of 26 splits | none (Hevy's claim) [S21] | **P** Adaptive Plan, 12 weeks [S23] | coach-designed guided strength workouts (2026-10, subscribers) [S24] | classes, 30+ goal programs; mostly bodyweight [S22] | human coaches build plans [S5] |
| Exercise demos | optional team-hosted videos (`videos.mjs`); coverage n/v | n/v | animated videos [S19] | 1,400+, each with a video [S23] | n/v | 1,200+ at-home workouts [S22] | n/v |
| Previous-set autofill | "Add set (copies the last)" within a session; previous *session* values: not confirmed in code | ✔ [S21] | n/v | n/v | n/v | n/v | n/v |
| Rest timer | ✘ (`REST_SEC=45` is only used for calorie maths) | ✔ auto [S21] | ✔ auto [S19] | n/v | n/v | n/v | n/v |
| Supersets | ✘ | ✔ free [S21] | ✔ [S19] | n/v | n/v | n/v | n/v |
| PR detection | ✘ (est. 1RM shown, `workoutStats.js`) | ✔ live PR + medal; 4 PR types [S21] | ✔ [S19] | n/v | n/v | n/v | n/v |
| Plate calculator | ✘ | ✔ (Hevy's claim) [S21] | ✔ listed; tier disputed [S19] | n/v | n/v | n/v | n/v |
| Per-lift charts | ✔ muscle progress/insights, per-exercise history | ✔; free = 3 months [S21] | ✔ volume/1RM [S19] | ✔ free [S23] | n/v | n/v | n/v |
| Share workout | ✘ | feed, leaderboards, free [S21] | ✔ share routines/workouts [S19] | community [S23] | 5 share formats for strength (2026-05) [S24] | work out with friends [S22] | n/v |
| Free-tier limits | none | 4 routines, 7 custom exercises [S21] | 3 routines [S19] | 7 custom exercises [S23] | n/v | no free plan ("not cancellable") [S22] | n/v |
| Price (as read) | free | $2.99/mo, $23.99/yr, $74.99 life [S21] | ₹389/mo, ₹1,799–2,449/yr [S19] | $12.99/mo, $69.99/yr [S23] | $5.99/mo, $79.99/yr (US) [S24] | ₹999/mo … ₹1,859/12 mo [S22] | coaching from ₹175 (snippet) [S5] |

### TC-MKT-006 · Hydration and habits (P2, P8)

| Feature | **NutriCheck** | WaterMinder | Waterllama | Habitica | Headspace / Calm / Insight Timer | Medisafe |
|---|---|---|---|---|---|---|
| Reminders | ✘ in-app push; daily e-mail reminders only (`daily-reminders.mjs`) | smart reminders [S20] | smart reminders, free [S20b] | n/v | n/v | dose reminders [S29] |
| Bottle / cup sizes, drink types | ✔ quick-add sheet, drinks card | cups + coffee, tea etc. [S20] | 40+ drinks **P**, custom cup free [S20b] | n/a | n/a | n/a |
| Streaks, badges | ✔ streak badge | n/v | ✔ streaks; challenges **P** [S20b] | ✔ gamified [S28] | n/v | n/v |
| Charts / history | ✔ | n/v | ✔ calendar; edit history **P** | n/a | n/a | n/a |
| Widgets / Watch | ✘ | ✔ [S20] | ✔ [S20b] | n/v | n/v | n/v |
| Guided meditation | ✘ timer + log only | n/a | n/a | n/a | libraries; Insight Timer has 300k+ guided, free, India launch 2026-03 [S30] | n/a |
| Supplements with dose reminders | ✔ record with taken-day ticks; **email** reminders behind a server switch (off by default) | n/a | n/a | n/a | n/a | ✔; **fully paid outside US from 2026-01-01** [S29] |
| Price | free | free + IAP, trial [S20] | free + premium [S20b] | free + $4.99/mo [S28] | Calm INR plans unclear [S30] | $4.99/mo or $39.99/yr [S29] |

Plant Nags and Streaks: n/v (no usable official page; third-party page says Streaks is $4.99 one-time). Inference: rivals gate custom drinks and history editing behind paid tiers, so a free tracker is competitive there; the real hole is **push**.

### TC-MKT-007 · Goals, progress, retention (P2, P3)

| Feature | **NutriCheck** | Lose It! | MyFitnessPal | Cronometer | HealthifyMe | Fittr / Cult.fit |
|---|---|---|---|---|---|---|
| Weight tracking + chart | ✔ weight edit + nudge (`WeightEdit.jsx`) | ✔ budget with weight-loss timeline [S12] | ✔ free [S7] | n/v | n/v | n/v |
| Goal projection date | n/v in code read | ✔ timeline [S12] | n/v | n/v | n/v | n/v |
| Weekly summary / charts | ✔ week chart; free; no history cap | n/v | n/v | free reports only 7-day window [S10] | n/v | Cult.fit weekly report [S22] |
| Streaks / badges | ✔ streaks per area, goal tracker (`goalTracker.js`) | n/v | n/v | n/v | n/v | Energy Meter, class rank [S22] |
| Challenges / community | ✘ | community and friends [S12] | n/v | n/v | n/v | active community (reviews) [S5] |
| Macro/micro targets | ✔ macros; micros as targets with lab-driven raises (`targets.js`) | **P** macros, vitamins, minerals [S12] | **P** custom macro goals [S7] | ✔ free, up to 95 nutrients [S10] | n/v | n/v |
| Adaptive calorie goal | ✘ (formula + lab nudges) | n/v | n/v | n/v | n/v | n/v |
| AI coach | ✘ | n/v | **P** AI Coach [S7] | **P** Crono Coach [S10] | Ria + human coaches [S2] | human coaches [S5] |

### TC-MKT-008 · Micronutrients and health conditions (P8)

| Feature | **NutriCheck** | Cronometer | HealthifyMe | MyFitnessPal | Lose It! |
|---|---|---|---|---|---|
| Vitamins/minerals per food | sugar, sat-fat, omega-3, vitamin D, iron, calcium, B12, C, K, Na, Mg, Zn as **AI estimates** or small reference table (20 foods); labelled estimates | up to 95 nutrients, free, 1M+ foods [S10] | n/v | n/v | **P** [S12] |
| Targets for diabetes / BP | ✘ condition programmes; targets reacting to lab markers (fibre, sat-fat, iron, D, B12) | n/v | n/v | n/v | BP, glucose, cholesterol metrics **P** [S12] |
| Lab-result reading | ✔ paste (ChatGPT hand-off), on-device parser, optional AI, review before save, consent, delete-all | Custom Biometrics **P** [S10] | n/v (mentions CGM-based insights [S2]) | n/v | health metrics **P** [S12] |
| Doctor-question list | ✔ (`doctorQuestions.js`) | n/v | n/v | n/v | n/v |
| Sodium / sugar alerts | ✔ limit tiles, amber/red (`tiles.js`) | n/v | n/v | n/v | n/v |
| Glycaemic index | tag only (`lowGI`/`highGI` in food tags) | n/v | n/v | n/v | n/v |

Caution: NutriCheck's lab guidance is "general wellness information, not medical advice" by design (`docs/health-reports.md`); its critical limits are marked as needing clinician review before release. Do not market it as clinical.

### TC-MKT-009 · Onboarding, pricing, trust (P1, P6)

| Item | **NutriCheck** | HealthifyMe | MyFitnessPal | FatSecret | Cult.fit |
|---|---|---|---|---|---|
| Time to first value / steps | welcome of 4 steps + targets; skippable; guest, no sign-up (`docs/onboarding.md`); not re-timed here | n/v | n/v | n/v | n/v |
| Forced sign-up / paywall | none | n/v | many features Premium [S7] | free; Premium ₹579–829/mo [S6] | paid classes [S22] |
| INR price | ₹0 | in-app ₹499–4,199 (Smart Plan, Healthify+); blog numbers unverified [S1] | ₹619/mo, ₹3,099/yr [S7] | ₹579–829/mo, ₹1,299–3,599/yr [S6] | ₹999/mo … [S22] |
| Ads | none | n/v | Premium is ad-free (so free has ads) [S7] | n/v | n/v |
| Store privacy label (developer-reported) | n/a (web) | health, location, photos, audio linked to user; identifiers used for tracking [S1] | n/v | n/v | n/v |
| Offline | ✔ guest data on device; offline entries sync on reconnect (QA run 2) | n/v | n/v | n/v | n/v |
| Rating | n/a | 4.6 (~67K, India store) [S1] | n/v | 4.7 (591, India) [S6] | 4.8 (~2.4K, US) [S5] |

DPDP Act 2023: no competitor page I could read made a DPDP statement (n/v). NutriCheck's minimum age is 13; the Act requires verifiable parental consent under 18, so this is a legal question for the CTO, not something this research settles.

### TC-MKT-010 · Discovery and public pages (P1, P5)

| Item | **NutriCheck** | HealthifyMe | FatSecret | Tarla Dalal | Nutritionix | CalorieKing |
|---|---|---|---|---|---|---|
| Per-food public pages | ✔ ~120, static HTML, hub `/calories`, sitemap, JSON-LD, build refuses implausible numbers (`calorie-pages.mjs`, `calorieCheck.js`) | blog posts with per-food figures, no dedicated per-food pages found [S1] | n/v | site returned 403 to fetch; n/v | n/v | not researched |
| Link from page to logging | ✔ "Open the app" → `/nutrition` | n/v | n/v | n/v | n/v | n/v |
| Page speed, snippet quality | static HTML; not measured here | n/v | n/v | n/v | n/v | n/v |

Reading: weak evidence either way; only NutriCheck's side is solid. Scale (120 vs thousands) is the thing to watch.

### TC-MKT-011 · Sharing, social, coaching (P2, P3)

| Feature | **NutriCheck** | HealthifyMe | Fittr | Strava | Hevy | MyFitnessPal |
|---|---|---|---|---|---|---|
| Share progress / meal / workout | ✘ (no `navigator.share` in code) | n/v | n/v | 5 strength share formats [S24] | feed, free; routine sharing [S21] | diary share with trainer/doctor (free) [S8] |
| Friends, challenges | ✘ | n/v | accountability groups in-app [S5] | core product | leaderboards [S21] | n/v |
| Coach chat / dietitian | ✘ | coaches and nutritionists; Ria [S2] | 700+ human coaches [S5] | guided workouts [S24] | n/v | AI Coach **P** [S7] |
| Family accounts | ✘ (one account = one person, by design) | n/v | n/v | n/v | n/v | n/v |

### TC-MKT-012 · Ranked gaps: see section (d).

### TC-MKT-013 · Indian languages and voice (P5, P1)

| Item | **NutriCheck** | HealthifyMe | FatSecret | MyFitnessPal | Fittr / Cult.fit |
|---|---|---|---|---|---|
| Interface language | English only (`<html lang="en">`) | India App Store lists English only [S1] | English + 22 others, **no Indian language** [S6] | n/v | English only (listings) [S5][S22] |
| Hindi / Hinglish food entry | typed text goes to Gemini, which may understand it; number words are English (`units.js NUMBER_WORDS`); **untested here** (see TC-NUT-056) | Ria: 14 Indian languages, Hinglish mixed input (vendor-reported via TechCrunch) [S2] | n/v | Meal Scan English only [S8] | n/v |
| Voice | ✘ | ✔ [S1][S2] | n/v | **P** [S7] | n/v |
| Vendor-claimed small apps | IndianNutri claims Hindi/English voice ("do roti aur dal"); NutriScan claims regional dish AI. Marketing pages only, unverified [S18] | | | | |

Reading: *nobody verified* ships an Indian-language interface except through an AI assistant. The differentiator is therefore Hinglish/Hindi **input** (cheap), not a translated UI (L).

### TC-MKT-014 · Privacy, export, deletion (P6, P8)

| Item | **NutriCheck** | MyFitnessPal | FatSecret | YAZIO | Cronometer | Hevy | HealthifyMe |
|---|---|---|---|---|---|---|---|
| Delete account in app | ✘ (no code path, S01 finding; TC-SEC-008) | ✔ app + web, permanent [S9] | ✔ Settings → Account Management [S6b] | ✔ Profile→Settings→Account, email link; a bug is noted on the page [S15b] | ✔ (forum answer, old) [S11b] | ✔ in-app, permanent [S21] | n/v |
| Delete health data only | ✔ one-tap delete-all of health reports/supplements, consent first (`deleteAllHealthData`) | n/v | n/v | n/v | n/v | n/v | n/v |
| Export own data | ✘ | **P** CSV by e-mail; free users can print / share diary [S8b] | n/v | ✘ none (GDPR requests via support) [S15c] | CSV (2025 reports say missing) [S11b] | ✔ CSV | n/v |
| Consent screen | ✔ for Health (version stored) | n/v | n/v | n/v | n/v | n/v | n/v |
| Privacy page / terms | ✔ `/terms`; health privacy wording on consent | n/v | n/v | n/v | n/v | n/v | n/v |
| Breach history | none known | 2018: ~150M accounts, emails + hashed passwords, no payment data [S9b] | n/v | n/v | n/v | n/v | n/v |

Reading: deletion is standard; export is *not* universal (YAZIO has none, MFP charges), but export is cheap and builds trust.

---

## (c) NutriCheck's real strengths (with evidence)

1. **Free photo and text AI logging.** MFP (Meal Scan, Premium), Cronometer (Photo Log, Gold), Lose It! (limited free tries), YAZIO (Pro) paywall it [S7][S10][S12][S15]. NutriCheck: up to 3 photos per lookup, no paywall (`netlify/functions/gemini.mjs`; daily AI cap applies).
2. **Lab report to food guidance, free, privacy-first.** Paste results, on-device parser first, AI only on request with identifiers stripped, consent first, owner-only storage, doctor-question list, one-tap delete. No rival page I read offered paste-in lab reading with food guidance (Cronometer Custom Biometrics and Lose It! metrics are manual trackers and paid) [S10][S12]. HealthifyMe may offer something similar through coaching; n/v.
3. **No account wall.** Guest mode in localStorage, with merge on sign-in tested over two QA runs (`qa/runs/2026-12-13-*`). Cult.fit and most paid apps gate value first.
4. **A free, evidence-checked workout planner.** `planRules.js` enforces 20 coded rules (weekly sets per muscle, 48 h rest, push/pull balance) each tied to ACSM or meta-analysis sources (`docs/gym-planner/research.md`). Hevy's plan builder is Pro; Strong has none; JEFIT's adaptive plan is $12.99/mo [S21][S19][S23].
5. **Public calorie pages with a sanity gate.** ~120 static pages, JSON-LD, sitemap; build skips foods that fail macro/range checks (`calorieCheck.js`). HealthifyMe appeared to rely on blog posts [S1].
6. **Indian-first units and wording** (katori/bowl, roti count words) in the entry box (`units.js`), and a cautious calorie-burn formula that subtracts resting burn (`exercises.js`).
7. **No ads, no paywall, one app** across food, workouts, water, meditation and health. Rivals split these over several apps or tiers (WaterMinder, Hevy, Medisafe, Calm are separate and paid).

---

## (d) Ranked gap list (max 15)

Impact: **Quit** (people leave or lose trust) · **Hurts** · **Nice**. Effort from this codebase: S ≤ 2 days, M ≈ 1–2 weeks, L > 2 weeks. Ranked by persona impact ÷ effort.

| # | Gap | Personas hurt | Who has it | Effort | Impact | Recommendation |
|---|---|---|---|---|---|---|
| 1 | **No account deletion, no data export** | P6, P8, P3 | Deletion: MFP, FatSecret, YAZIO, Hevy, Cronometer. Export: MFP (paid), Hevy, JEFIT, Cronometer [S6b][S9][S21] | M (delete across `users/{uid}/**` + auth re-auth; `deleteAllHealthData` already exists). Export alone: S (JSON/CSV from the same stores) | **Quit** (trust; DPDP/store-policy risk) | **Build now.** Cheapest trust win; also closes TC-SEC-008. |
| 2 | **Thin deterministic Indian food table**: ~120 fixed foods, rest AI each time | P5, P1 | HealthifyMe claims 20,000+; IFCT has 528 foods with sources [S1][S16] | M for a reviewed top ~150–500 (import IFCT, tag source, keep the build's checks) | **Quit** if numbers wobble between lookups, otherwise Hurts | **Build now**, starting with the most-logged dishes; show "Source: IFCT 2017". |
| 3 | **No voice entry** (Hindi/Hinglish) | P1, P2, P5, P9 | HealthifyMe (Ria), MFP P, Lose It!, Cronometer P [S1][S2][S7][S10][S12] | S–M (Web Speech API on Android Chrome; text hand-off to the existing lookup). iOS installed PWA likely unsupported | **Hurts** | **Build now** for Android Chrome behind feature detection; test `hi-IN` on real phones first. S-effort stopgap: keyboard-mic hint. |
| 4 | **Gym basics missing**: rest timer, PR badge, previous-session autofill, supersets | P4, P3 | Hevy, Strong (rest timer, PR, supersets) [S21][S19] | S (timer, PR via `workoutStats.js` e1RM) to M (supersets) | **Hurts** | **Build now** timer + PR + autofill; supersets later. |
| 5 | **Email-only reminders, no push** | P2, P7 | Every habit app; iOS Home-Screen PWAs support web push since 16.4, no action buttons [S20][S26] | M (service worker push + token store + schedule) | **Hurts** (return rate) | **Next sprint.** Retention lever for P2; ask-permission-on-tap rule on iOS. |
| 6 | **No barcode scanner** (packaged foods) | P1, P2 | Cronometer (free), MFP P, Lose It!, FatSecret, YAZIO [S6][S10][S7] | M (camera scan lib + Open Food Facts or similar; Indian coverage unverified) | **Hurts** | **Next sprint**; check Indian pack coverage before committing. |
| 7 | **No saved meals / copy yesterday** (not confirmed in code; only per-food favourites) | P2, P3 | Cronometer "Repeat Items" P [S10]; others n/v | S–M | **Hurts** (repeat meal is the daily task; target 5 taps) | **Next sprint**; first verify in the running app, then measure taps. |
| 8 | **Hindi/Hinglish input unverified; UI English only** | P5, P1 | HealthifyMe Ria (vendor claim) [S2]; UI English everywhere checked | Verify: S. Hindi UI: L | **Hurts** (input), **Nice** (UI) | **Next sprint**: run TC-NUT-056, fix number words; **skip** full i18n now. |
| 9 | **Micronutrient depth is AI estimates** | P8 | Cronometer 95 nutrients, free [S10] | L (reviewed per-food micro data) | **Hurts** for P8 | **Later**, grow via gap 2's IFCT import (it carries many micros). |
| 10 | **No share (progress, day, workout)** | P2, P3 | Strava, Strong, Hevy, MFP diary share [S24][S19][S21][S8b] | S (`navigator.share` text/card) | **Nice** (growth loop) | **Next sprint** small; helps TC-GRO share-preview goals. |
| 11 | **No home-screen quick actions** (water, add food) | P2, P9 | WaterMinder widgets; Waterllama [S20] | S for manifest app shortcuts (Android Chrome; iOS and widget status unverified) | **Nice** | **Next sprint** if time; widgets themselves: skip. |
| 12 | **No guided meditation** (timer + log only) | P2 | Headspace, Calm, Insight Timer (free library, India launch 2026-03) [S30] | L (content) | **Nice** | **Skip**; link out or leave. |
| 13 | **No wearable / Health Connect / Apple Health sync** | P3, P4 | HealthifyMe, Cronometer, Hevy, JEFIT, Fittr [S1][S11][S21] | L (native wrapper; no web API) [S27] | **Nice** now, **Hurts** for gym users later | **Skip now**; offer manual steps/weight. Revisit if the app gets a Play Store wrapper. |
| 14 | **No coach / community / challenges** | P2, P1 | HealthifyMe, Fittr, Cult.fit, Lose It! [S2][S5][S22][S12] | L (people, moderation) | **Nice** | **Skip.** Not a PWA-solo-team fit. |
| 15 | **Public pages are 120 vs a category that wants thousands** | P1, P5 | scale of HealthifyMe's content n/v | S per batch (add `food(...)` lines) | **Nice** | **Ride along with gap 2.** |

---

## (e) What not to build

- **Wearable sync** as a PWA feature: impossible without native code (Health Connect has no web API; HealthKit believed same) [S27]. Don't promise it.
- **Human coaching, dietitian chats, community and challenges:** Fittr, HealthifyMe, Cult.fit sell people. Not a small-team product.
- **Full Hindi (or 14-language) interface translation:** nobody verified does it; input is the cheap win.
- **Guided-meditation content library:** Insight Timer gives 300k+ free; not worth competing.
- **iOS notification action buttons or interactive widgets:** unsupported or unverified for PWAs.
- **Ads or a paywall on photo logging:** the free photo lookup is the sharpest edge against MFP/Cronometer/YAZIO. If a daily AI cap needs money later, cap, don't gate.
- **A dedicated CGM/smart-scale hardware tie-in** (HealthifyMe, Fittr own hardware).

---

## (f) Sources and what could not be verified

All read 2026-12-13 unless dated. Many via search-result text, because official sites blocked fetching; those are flagged.

- [S1] HealthifyMe, App Store India — https://apps.apple.com/in/app/id943712366 (photo, voice, 20,000+ Indian foods, INR in-app range, privacy label, rating). Blog claims about barcode/pricing (nutriscan.app) are competitor marketing: unverified.
- [S2] TechCrunch, 2025-12-02 (Ria, 50+ languages, 14 Indian, Hinglish, 45M users) — https://techcrunch.com/2025/12/02/healthify-upgrades-its-ai-assistant-ria-with-real-time-conversation-capabilities
- [S5] Fittr, App Store — https://apps.apple.com/app/id1332568703; Cult.fit US listing https://apps.apple.com/us/app/id1217794588; Fittr pricing help page (snippet only, page 404) https://fittr.freshdesk.com/support/solutions/articles/82000896631
- [S6] FatSecret, App Store India — https://apps.apple.com/in/app/id347184248; [S6b] deletion: https://foods.fatsecret.com/Default.aspx?pa=adi
- [S7] MFP Premium (INR) — https://www.myfitnesspal.com/premium; [S8] Premium features/Meal Scan https://support.myfitnesspal.com/hc/en-us/articles/360032625951; [S8b] export FAQ https://support.myfitnesspal.com/hc/en-us/articles/360032273352; [S9] delete account https://support.myfitnesspal.com/hc/en-us/articles/360032622451; [S9b] 2018 breach, SEC exhibit https://www.sec.gov/Archives/edgar/data/0001336917/000133691718000012/exhibit991march292018.htm (2018-03-29). USD prices from a third-party summary: unverified.
- [S10] Cronometer Gold — https://cronometer.com/gold; [S11] devices https://support.cronometer.com/hc/en-us/articles/360018579072; [S11b] export/delete forum answers (old): https://forums.cronometer.com/discussion/777 , /discussion/1342
- [S12] Lose It!, App Store — https://apps.apple.com/us/app/-/id297368629; [S13] press release 2025-04 https://www.newswire.com/news/lose-it-finds-ai-powered-logging-boosts-weight-loss-success-and-22557702 (3-try cap secondhand). loseit.com unreachable.
- [S14] YAZIO, App Store India — https://apps.apple.com/IN/app/id946099227; [S15] AI scan https://help.yazio.com/hc/en-us/articles/39137901903889; [S15b] deletion https://help.yazio.com/hc/en-us/articles/202371931; [S15c] export https://help.yazio.com/hc/en-us/articles/52664956728337
- [S16] IFCT 2017 on FAO — https://www.fao.org/food-composition/tables-and-databases/detail/(country--date)-title-9/en ; community data https://ifct2017.github.io
- [S17] NutriSense (self-claim) https://arka1985.github.io/EpiSense/Nutrition/index.html
- [S18] IndianNutri https://indiannutri.lovable.app/ , NutriScan https://nutriscan.app/apps/track-food-en (vendor marketing only)
- [S19] Strong, App Store India — https://apps.apple.com/in/app/id464254577
- [S20] WaterMinder https://apps.apple.com/us/app/id653031147; [S20b] Waterllama https://apps.apple.com/us/app/id1454778585
- [S21] Hevy compare/pricing (Hevy's own, biased) https://www.hevyapp.com/compare/strong/ , https://www.hevyapp.com/hevy-pricing-comparison/ ; help articles https://help.hevyapp.com/hc/en-us/articles/35649367857175 , /35361029194647
- [S22] Cult.fit — https://www.cult.fit/live
- [S23] JEFIT (its own llms.txt) — https://www.jefit.com/llms.txt
- [S24] Strava strength, 2026-05-21 — https://9to5mac.com/2026/05/21/strava-adds-dedicated-strength-training-support-for-sets-reps-weight-and-muscle-groups/ ; guided workouts 2026-10-15 (snippet) https://9to5mac.com/2026/10/15/strava-announces-coach-designed-strength-workouts-with-live-set-and-rep-tracking/
- [S25] SpeechRecognition — https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition ; https://caniuse.com/web-speech
- [S26] iOS web push — https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ ; action buttons: https://developer.apple.com/forums/thread/726793 (secondary)
- [S27] Health Connect / Google Fit — https://developer.android.com/health-and-fitness/guides/health-connect , https://developer.android.com/health-and-fitness/health-connect/migration/fit/faq
- [S28] Habitica https://apps.apple.com/app/id994882113
- [S29] Medisafe https://help-center.medisafe.com/en/articles/13052285
- [S30] Insight Timer India launch https://theprint.in/ani-press-releases/worlds-largest-free-wellness-app-insight-timer-launches-in-india/2875253 ; Headspace India listing https://apps.apple.com/in/app/id493145008 ; Calm https://support.calm.com/hc/en-us/articles/360008240934

### Could not verify (do not quote these as facts)
- **HealthifyMe:** account deletion, export, DPDP statement, offline mode, free-tier limits, whether Snap is paywalled, barcode, saved meals, diabetes/PCOS/thyroid programmes, official INR page (official site blocked).
- **MyFitnessPal / Lose It!:** official USD prices, database size, Indian food coverage, India availability of Meal Scan / Snap It, Lose It! export/deletion, Apple Health/Strava sync for MFP.
- **FatSecret:** Indian food count, export, voice, ads, DPDP. **YAZIO:** official free/Pro matrix, barcode tier. **Cronometer:** current CSV tier.
- **Tarla Dalal** (403), **CalorieKing** (not researched), **Nutritionix** Indian coverage, **Lifesum** (conflicting prices, nothing reliable), **Plant Nags**, **Streaks** features, **Habitica** beyond price.
- **All:** copy-yesterday / recents details, thali combos, glycaemic index, streak/badge/challenge/adaptive-goal specifics, per-food public-page counts, family accounts, DPDP statements.
- **Platform:** HealthKit web access, Android notification-action support, PWA widgets / App Shortcuts status in 2026, `hi-IN` speech quality, Google Health API terms.
- **NutriCheck side:** all NutriCheck cells come from reading the code, not from timing the running app; "not found in code" means my grep found nothing, not that I exercised the feature (copy-yesterday and previous-session autofill in particular should be checked in the app before acting on gaps 4 and 7).
