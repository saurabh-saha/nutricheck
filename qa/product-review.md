# Product review lenses

Beyond bugs and personas (`qa/personas.md`). A reviewer agent works through each lens, reads the app, the public pages and the code, and writes findings to the sprint board labelled `adoption`, `ease`, `feature` or `science`.
Each finding has: what, evidence (page, file, or measurement), impact on adoption (Quit / Hurts / Minor), effort (S / M / L).

## 1. Growth and adoption
- **Found and arriving:** public `/calories` pages (speed, search snippet, a clear path from "calories in 2 roti" into logging it), sitemap, share previews (title and picture) when a link is pasted into chat.
- **Try before onboarding:** can a visitor log one food without the 5-step onboarding?
- **Activation:** define it (first meal logged within a few minutes) and time it for persona P1.
- **Install and return:** install prompt timing, how iPhone users are told to add the app to the home screen, whether reminder emails are worth opening, what brings someone back on day 3 and day 7 (streaks, weekly summary, goal progress).
- **The "Log in" ask:** when the "Saved on this device only" banner shows and how often; whether people know what happens to their guest data on login (P6).
- **Sharing:** anything a user can share (progress, a meal, a goal).
- **Measurement:** which analytics events exist (onboarding steps, first log, day-7 return). Missing events are a finding.

## 2. Ease of use (effort to log)
Count it, do not guess. For each common task record taps, typing and seconds, from opening the app:
- log a meal typed in words, from a photo, a repeated meal (recent/favourite), a whole day copied from yesterday;
- log water; log one set of an exercise; start and finish a workout;
- change the goal, edit or delete an entry, see the day total.
Flag any task over: 3 taps for water, 5 taps or 20 seconds for a repeat meal, 10 seconds for a set.
Ask: is manual entry too much work? What is the fastest path a returning user has, and do they find it?

## 3. Market and feature gaps
Compare with 4 to 6 other food, workout and habit trackers used in India: what each does faster, and what this app lacks. Candidates to check, from what a quick look at the code did and did not show:
- not found in the code: voice entry, saved meals / meal templates, health-platform sync (Apple Health, Health Connect) for steps and workouts, wearable data;
- found, so check the quality: photo analysis, recent and favourite foods, streaks, goals, hydration, mind.
Rate each gap by how much it matters to the personas, and by effort. Output is a short ranked list, not a roadmap.

## 4. Scientific validity
Wrong numbers lose trust fastest, so check them against published references and write down the source.
- **Calories and macros:** a checked list of about 30 common Indian dishes with a sane range per standard portion (e.g. ICMR-NIN food composition tables); the app's answer should fall inside it and be the same on repeat lookups.
- **Targets:** BMR and daily calorie formula in `src/utils/goals.js` (which equation, activity multipliers, the 1200 / 1500 kcal floors), protein per kg of body weight, water by weight, step and sleep defaults.
- **Exercises:** muscle groups and equipment correct for each exercise; sets, reps and rest within accepted ranges for the goal (strength, size, endurance); weekly volume per muscle group; progression and deload suggestions; calories burned per exercise (MET values) and how they are shown next to food calories.
- **Plans:** is a suggested split balanced (push and pull, legs, rest days), safe for beginners, and does it respect injuries or equipment the user entered?
- **Health reports:** lab ranges and units, and wording that stays out of medical advice.
- Any claim in the app that sounds like medical or nutrition advice is a finding unless it cites a source.
