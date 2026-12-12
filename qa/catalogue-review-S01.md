# Catalogue review, sprint S01

Branch `claude/qa-catalogue-review-cc0910` (off `chore/qa-sprint-team`). No scenario was run and no app code changed.

## Totals

448 scenarios: 444 active, 4 retired. 83 added, 143 reviewed. Active by priority: P0 31, P1 162, P2 174, P3 77.

| Area | Active | Added |
|---|---|---|
| home 19, food 7, hydration 16, mind 10, health 15, goals 17, history 17, profile 9, settings 6, auth 8, pwa 9, admin 6 | unchanged | 0 |
| nutrition | 58 | 3 (NUT-056..058) |
| body | 32 | 4 (BODY-029..032) |
| persona | 27 | 4 (PER-024..027) |
| ease | 18 | 3 (EASE-017..019) |
| growth | 28 | 5 (GRO-026..030) |
| science | 65 | 12 (SCI-055..066) |
| perf | 17 | 4 (PERF-014..017) |
| market | 14 | 2 (MKT-013..014) |
| data (new) | 13 | 13 |
| a11y (new) | 10 | 10 |
| sec (new) | 13 | 13 |
| inp (new) | 10 | 10 |

`areas` in `qa/config.yml` now includes data, a11y, sec, inp.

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
