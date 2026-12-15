// Server-side Gemini proxy. The API key lives only in Netlify (GEMINI_API_KEY)
// and never reaches the browser. Prompts are built here, so this endpoint
// can't be used as a general-purpose Gemini proxy.
import { extractJsonFromText } from '../../src/utils/extractJson.js';
import { describeServing, cleanPortionData } from '../../src/utils/units.js';
import { cleanExtras, ALL_EXTRA_KEYS as EXTRA_KEYS } from '../../src/utils/nutrientExtras.js';
import { checkOrigin, verifyFirebaseUser, consumeQuota, readCache, writeCache, catalogPut } from '../lib/guard.mjs';
import { generate, hasAI } from '../lib/ai.mjs';
import { mealIdeas, missFixes, fixesRequest } from '../lib/advice.mjs';
import { askRequest, askPrompt, cleanAnswer, rejectedPrompt } from '../lib/ask.mjs';
import { sanitizeAiExercise } from '../../src/utils/customExercise.js';
import { sanitizeAiPlan, AI_MAX_EXERCISES, AI_MAX_SETS } from '../../src/utils/aiPlan.js';
import { EXERCISES } from '../../src/utils/exercises.js';
import { PARTS, PART_LABEL } from '../../src/utils/gymPlan.js';
import { weekRange, CORE, WEEKDAYS } from '../../src/utils/planRules.js';

const MAX_IMAGES = 3;
const MAX_ITEMS = 8; // foods in one search; longer lists are the AI guessing
const MAX_IMAGE_BASE64 = 1_500_000; // per photo (~1.1 MB); body limit is 6 MB
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const IMAGES = ['badfats.webp', 'calorie.webp', 'carbs.webp', 'fiber.webp', 'goodfats.jpg', 'minerals.jpg', 'protein.webp', 'vitamins.webp'];

// Keep in sync with nutrientMap in src/utils/nutritionTracker.js
const NUTRIENT_KEYS = ['calories', 'protein', 'fat', 'carbs', 'vitamins', 'minerals', 'fiber'];
// Estimated extras, optional: the app treats a missing one as unknown, never as 0 (src/utils/nutrientExtras.js).
const EXTRAS = { sugar: 0, saturatedFat: 0, omega3: 0, vitaminD: 0, epaDha: 0, iron: 0, calcium: 0, vitaminB12: 0, vitaminC: 0, potassium: 0, sodium: 0, magnesium: 0, zinc: 0 };
const jsonTemplate = JSON.stringify({ ...Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, 0])), ...EXTRAS }, null, 2);
const EXTRAS_RULE = '"sugar" (total sugars), "saturatedFat" and "omega3" (plant omega-3, ALA) are in grams and "vitaminD" is in micrograms, all with ONE decimal place (for example 0.4). "epaDha" (fish omega-3, EPA plus DHA) is in whole milligrams. "iron", "vitaminC", "magnesium" and "zinc" are in milligrams with one decimal, "calcium", "potassium" and "sodium" in whole milligrams, "vitaminB12" in micrograms with one decimal. If you cannot estimate one of them, use null rather than 0.';

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const clean = (v, max = 100) => String(v ?? '').replace(/["`\\]/g, '').slice(0, max).trim();

// `dish` is just the food name ("idli"); `serving` adds the amount for the nutrition.
const suggestionsPrompt = (dish, serving) => `
Create exactly 3 dish suggestions for ${serving ? `this serving: "${serving}"` : 'the meal in the photo(s)'}.
If photos are attached, they show the same meal (possibly from different angles or parts of the plate).
Rules:
1. ${dish
    ? `The FIRST suggestion's name MUST be exactly "${dish}". Do not modify, expand, or reinterpret it.`
    : 'Infer the most likely dish from the photo(s) and use it as the first suggestion.'}
2. The second and third suggestions should be close variants (different styles, toppings, ingredients).
3. Names are dish names only. Never put the quantity or unit in the name (write "Masala dosa", not "1 piece of Masala dosa").
4. "nutrition" is for the FULL serving described above (or what is visible in the image).
5. "per100g" is the same dish per 100 g (or 100 ml for drinks).
6. "unitGrams" is the typical weight in grams of ONE bowl (~250 ml katori), ONE piece, ONE plate and ONE cup (~240 ml) of this dish, as eaten in India. Give your best estimate for every unit, even unusual ones.
7. "defaultUnit" is the most natural way to count this dish: "piece" (eggs, roti, idli, fruit), "bowl" (dal, curry, rice), "plate" (biryani, thali), or "cup" (drinks).

For each suggestion, include:
- name (string)
- image (string): one of these file names ${JSON.stringify(IMAGES)}
- nutrition and per100g (objects in this format):
${jsonTemplate}
- unitGrams: {"bowl": int, "piece": int, "plate": int, "cup": int}
- defaultUnit: "piece" | "bowl" | "plate" | "cup"

Output: strictly a JSON array of 3 objects: [{"name": "...", "image": "...", "nutrition": {...}, "per100g": {...}, "unitGrams": {...}, "defaultUnit": "..."}, ...]
All other nutrition values must be integers. ${EXTRAS_RULE} Use kcal for calories, grams (g) for all other values. JSON only, no extra text.`;

// One object per food in a search that named several ("2 rotis, dal and rice").
const itemsPrompt = (text, foods) => `
Someone logged this meal: "${text}".
The app's rough guess at the separate foods: ${JSON.stringify(foods)}. It is only a hint: it may have missed a split ("rice and mixed veg" is two foods) or split a single dish.
Rules:
1. Return ONE object per food actually eaten, in the order they were written. A single dish gives a single object.
2. Correct the split if it is wrong: merge parts that are really one dish ("sweet and sour chicken"), and separate any food that was missed. Never invent a food that was not mentioned.
3. "name" is the dish name only, never the amount ("Roti", not "2 rotis").
4. "quantity" and "unit" are the amount eaten. Use what was written; when no amount was given, use the usual single serving in India.
5. "unit" is one of: "piece", "bowl", "plate", "cup", "g", "ml".
6. "nutrition" is for that food at that quantity and unit, not for the whole meal.
7. "per100g" is the same food per 100 g (or 100 ml for drinks).
8. "unitGrams" is the typical weight in grams of ONE bowl (~250 ml katori), ONE piece, ONE plate and ONE cup (~240 ml) of this food, as eaten in India.
9. "defaultUnit" is the most natural way to count this food.

For each food, include:
- name (string)
- quantity (number), unit (string)
- image (string): one of these file names ${JSON.stringify(IMAGES)}
- nutrition and per100g (objects in this format):
${jsonTemplate}
- unitGrams: {"bowl": int, "piece": int, "plate": int, "cup": int}
- defaultUnit: "piece" | "bowl" | "plate" | "cup"

Output: strictly a JSON array, one object per food, at most ${MAX_ITEMS}. All other nutrition values must be integers. ${EXTRAS_RULE} Use kcal for calories and grams (g) for everything else. JSON only, no extra text.`;

// Is a typed exercise one the app has, or a new one? And which muscle group does it work?
const exercisePrompt = (text, known) => `
A gym app user typed an exercise name: "${text}".

Exercises the app already has (id: name):
${known.map((k) => `${k.id}: ${k.name}`).join('\n')}

1. If the typed name is the SAME exercise as one in the list (a synonym, a different wording, or a spelling mistake), answer with that id. A variation with its own name (a different grip, stance, equipment or position, such as a zercher squat next to squats) is NOT the same exercise: that is a new one.
2. Otherwise it is a new exercise: give a clean name and classify it.
   - category: one of chest, back, shoulders, arms, legs, glutes, core, other (core = abdominals, obliques and trunk moves such as woodchoppers; other = cardio, sports, stretching, anything that is not one of the first seven)
   - kind: "reps" for lifting or bodyweight moves counted in sets and reps, "time" for anything counted in minutes
   - for "reps": met = a number 2.5-8 (effort of the move), secPerRep = seconds per repetition, 1.5-5
   - for "time": met = [light, moderate, hard], three increasing numbers

Output: strictly one JSON object, no extra text.
Matched: {"match": "<id from the list>"}
New: {"match": null, "name": "Cable lateral raise", "category": "shoulders", "kind": "reps", "met": 3.5, "secPerRep": 3}`;

// A gym plan for one week from the person's goal, level, days, weights and current plan.
const GYM_LIFTS = EXERCISES.filter((e) => e.kind === 'reps' && (PARTS.includes(e.category) || CORE.includes(e.id)));
const planPrompt = (r) => `
You are a strength coach writing ONE week of a gym plan for an app. Be practical and conservative.

The person
- Goal in their words: ${r.motive || 'not given'}
- Experience: ${{ new: 'just starting (under 3 months of lifting)', some: 'some months (3 to 12 months)', regular: 'a regular lifter (a year or more)' }[r.level]}. Focus: ${{ balanced: 'balanced', upper: 'grow the upper body', lower: 'grow the lower body' }[r.focus]}. Training days a week: ${r.perWeek}.
- Weight (kg) they lift now for about 10 reps of each body part's main lift, taken from their own workout log (not given means they have no history yet):
${PARTS.map((p) => `  ${PART_LABEL[p]}: ${r.parts[p].kg ? r.parts[p].kg + ' kg' : 'not given'}`).join('\n')}
${r.current.length ? `- Their current plan (reps x kg per set):\n${r.current.map((d) => `  ${d.name}: ${d.exercises.map((e) => `${e.id} ${e.sets.map((x) => x.join('x')).join(',')}`).join('; ')}`).join('\n')}` : '- They have no plan yet.'}
${r.weekNo === 2 ? '\nThis is WEEK 2. Week 1 is the current plan above. Progress it: add about 2.5 kg to the main lifts or one rep per set, and swap one or two accessory exercises for variety. Keep the same days.' : ''}

Rules
- Use ONLY these exercise ids (id: name, body part):
${GYM_LIFTS.map((e) => `${e.id}: ${e.name}, ${CORE.includes(e.id) ? 'core' : e.category}`).join('\n')}
- Exactly ${r.perWeek} workouts. Each day 4-${r.perDay} exercises (they asked for at most ${r.perDay}), 3-4 sets each, 10-${Math.min(20, r.perDay * 4)} working sets in total, and never more than 10 sets for one muscle in a day (quads, hamstrings, calves, glutes, chest, back, delts, biceps, triceps).
- Weekly working sets per body part to land in (focus parts must get more than the rest): ${PARTS.map((p) => { const [lo, hi] = weekRange({ level: r.level, focus: r.focus, perWeek: r.perWeek }, p); return `${PART_LABEL[p]} ${lo}-${hi}`; }).join(', ')}.
- Default layout is a body-part split: Chest & arms; Back & shoulders; Legs; Glutes. With three days fold legs and glutes together; with two days do two full-body days. Add days for the focus: an extra upper day to grow the upper body, an extra legs & glutes day to grow the lower body.
- Must include: for legs a knee exercise (leg press, squats, lunges...) AND a hamstring exercise (romanian deadlift or leg curl); for back a pulldown or pull-up AND a row; for shoulders a lateral raise. Back sets at least chest sets minus 2.
- Pick one version of a movement for the week: not both hip thrust and hip thrust machine (or glute bridge), not both reverse pec deck and rear delt fly, not both chest press and bench press, not both squats and goblet squats, not both shoulder press and overhead press, not two kinds of fly. Repeating the same exercise on another day is fine.
- The first big lift of a body part on a day may be a pyramid: about 25% under their weight on the first set, climbing each set while reps fall (12, 10, 8, 6 reps at 30, 35, 40, 45 kg for someone on 40 kg). Only for big lifts (presses, pulldowns, rows, leg press, squats, hip thrust, romanian deadlift). Everything else is straight sets of 10-15 at one sensible weight. Bodyweight moves have kg 0. If no weight is known use null.
- The workouts fall on ${(WEEKDAYS[r.perWeek] || []).join(', ')} in the order you list them. Never train the same muscle hard (3+ sets) on two days in a row; leave at least 48 hours.
- ${r.perDay >= 5 ? `Include one core exercise (leg raises, crunches, russian twists or bicycle crunches, 3 sets of 15) on ${r.perWeek >= 4 ? 2 : 1} day${r.perWeek >= 4 ? 's' : ''}${r.perWeek >= 3 ? ', and calf raises once in the week' : ''}. They count toward the exercises a day.` : 'No room for core or calves with 4 exercises a day; skip them.'}
- Big multi-joint lifts first in each day, isolation moves after.
- Name each day only for the body parts it trains (like "Chest & arms" or "Full body"). Never name a day for something it does not train, such as "Core".
- note: one or two plain sentences on why the plan fits their goal.

Output strictly one JSON object, no extra text:
{"note": "...", "perWeek": ${r.perWeek}, "parts": {"chest": {"days": 1}, "back": {"days": 1}, "shoulders": {"days": 1}, "arms": {"days": 1}, "legs": {"days": 1}, "glutes": {"days": 1}}, "sessions": [{"name": "Chest & arms", "exercises": [{"id": "chest-press", "sets": [[12, 30], [10, 35], [8, 40], [6, 45]]}]}]}`;

const MAX_ESTIMATE = 20;
const estimatePrompt = (dishes) => `
Estimate these nutrients for each logged food, each exactly as described (amount included): ${JSON.stringify(dishes)}.
Return strictly a JSON array with ONE object per food, in the same order, each like:
{"sugar": 0, "saturatedFat": 0, "omega3": 0, "vitaminD": 0, "epaDha": 0, "iron": 0, "calcium": 0, "vitaminB12": 0, "vitaminC": 0, "potassium": 0, "sodium": 0, "magnesium": 0, "zinc": 0}
${EXTRAS_RULE} JSON only, no extra text.`;

const nutritionPrompt = (serving) => `
Give a nutrition breakdown for the following serving: "${serving}".
Return strictly this JSON format:
${jsonTemplate}
All other values must be integers. ${EXTRAS_RULE} Use grams (g) for everything and kcal for calories. Do not include any units in the values.
Return only this JSON object, no explanations, no nested structures.`;

// The AI's estimates for sugar, saturated fat and omega-3 are kept only when they are sane numbers.
const withCleanExtras = (item) => ({ ...item, ...(item.nutrition ? { nutrition: cleanExtras(item.nutrition) } : {}), ...(item.per100g ? { per100g: cleanExtras(item.per100g) } : {}) });

export default async (req, context) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });
  if (!checkOrigin(req)) return json(403, { error: 'Forbidden' });

  let uid = null;
  try {
    uid = await verifyFirebaseUser(req);
  } catch {
    return json(401, { error: 'Your session expired. Please log in again.' });
  }

  if (!hasAI()) return json(500, { error: 'GEMINI_API_KEY is not configured' });

  let body;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'Invalid JSON body' });
  }

  const { kind = 'suggestions' } = body || {};
  const beforeAI = () => consumeQuota({ uid, ip: context?.ip }).catch((err) => {
    console.error('Quota check failed, allowing request:', err.message);
    return null;
  });
  if (kind === 'ideas' || kind === 'fixes') {
    if (kind === 'fixes' && !fixesRequest(body).misses.length) return json(400, { error: 'Nothing to fix' });
    const { result, cached, blocked } = await (kind === 'ideas' ? mealIdeas : missFixes)(body, { beforeAI });
    if (blocked) return json(429, { error: blocked });
    return result ? json(200, { result, ...(cached ? { cached } : {}) }) : json(502, { error: 'AI service unavailable, please try again' });
  }
  // "Ask about your data": answered from the summary the browser sends (the person's own last two weeks). Not cached: it is personal and changes daily.
  if (kind === 'ask') {
    const asked = askRequest(body);
    if (asked.question.length < 3) return json(400, { error: 'Type a question' });
    const blocked = await beforeAI();
    if (blocked) return json(429, { error: blocked });
    const parsed = await generate({ parts: [{ text: askPrompt(asked) }], parse: (t) => cleanAnswer(extractJsonFromText(t), asked), label: 'ask', budgetMs: 9500 });
    if (!parsed) return json(502, { error: 'AI service unavailable, please try again' });
    // The AI suggested a plan change the planner rules refuse: tell it why and let it answer again, once.
    let final = parsed;
    if (parsed.rejected) {
      const again = await generate({ parts: [{ text: askPrompt(asked) + rejectedPrompt(parsed.rejected) }], parse: (t) => cleanAnswer(extractJsonFromText(t), asked), label: 'ask-retry', budgetMs: 9500 });
      final = again && (again.planOptions?.length || !parsed.planOptions?.length) ? again : parsed;
    }
    const result = { ...final };
    delete result.rejected;
    return json(200, { result });
  }
  if (kind === 'plan') {
    // Inputs are re-read and clamped here, so the prompt only ever holds short, plain values.
    const num = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d);
    const req = {
      motive: clean(body?.motive, 280),
      level: ['new', 'some', 'regular'].includes(body?.level) ? body.level : 'some',
      focus: ['balanced', 'upper', 'lower'].includes(body?.focus) ? body.focus : 'balanced',
      perWeek: Math.round(num(body?.perWeek, 2, 6, 3)),
      perDay: Math.round(num(body?.perDay, 4, 6, 6)),
      weekNo: body?.weekNo === 2 ? 2 : 1,
      parts: Object.fromEntries(PARTS.map((p) => [p, {
        days: Math.round(num(body?.parts?.[p]?.days, 0, 4, 0)),
        kg: num(body?.parts?.[p]?.kg, 0, 300, 0) || null,
      }])),
      current: (Array.isArray(body?.current) ? body.current : []).slice(0, 7).map((d) => ({
        name: clean(d?.name, 40) || 'Day',
        exercises: (Array.isArray(d?.exercises) ? d.exercises : []).slice(0, 8).map((e) => ({
          id: clean(e?.id, 40),
          sets: (Array.isArray(e?.sets) ? e.sets : []).slice(0, 6).map((x) => {
            const reps = Array.isArray(x) ? x[0] : x?.reps;
            const kg = Array.isArray(x) ? x[1] : x?.kg;
            return [Math.round(num(reps, 1, 30, 10)), kg == null ? 0 : num(kg, 0, 300, 0)];
          }),
        })).filter((e) => e.id),
      })),
    };
    const ids = GYM_LIFTS.map((e) => e.id);
    const key = ['v3', 'plan', JSON.stringify(req)];
    try {
      const cached = await readCache(key);
      const hit = cached && sanitizeAiPlan(cached, ids);
      if (hit) return json(200, { result: hit, cached: true });
    } catch (err) {
      console.warn('Cache read failed:', err.message);
    }
    const blocked = await beforeAI();
    if (blocked) return json(429, { error: blocked });
    const parsed = await generate({ parts: [{ text: planPrompt(req) }], parse: extractJsonFromText, label: 'plan', budgetMs: 9500 });
    const result = parsed && sanitizeAiPlan(parsed, ids);
    if (!result) return json(502, { error: 'AI service unavailable, please try again' });
    await writeCache(key, parsed).catch((err) => console.warn('Cache write failed:', err.message));
    return json(200, { result });
  }
  if (kind === 'exercise') {
    const text = clean(body?.text, 80);
    if (text.length < 2) return json(400, { error: 'Provide an exercise name' });
    const known = (Array.isArray(body?.known) ? body.known : []).slice(0, 200)
      .map((k) => ({ id: clean(k?.id, 40), name: clean(k?.name, 60) })).filter((k) => k.id && k.name);
    const key = ['v2', 'exercise', text.toLowerCase()]; // v2: variations are new exercises, not matched to the base move (older cached matches are not reused)
    const ids = known.map((k) => k.id);
    try {
      const cached = await readCache(key);
      const hit = cached && sanitizeAiExercise(cached, ids);
      if (hit) return json(200, { result: hit, cached: true });
    } catch (err) {
      console.warn('Cache read failed:', err.message);
    }
    const blocked = await beforeAI();
    if (blocked) return json(429, { error: blocked });
    const parsed = await generate({ parts: [{ text: exercisePrompt(text, known) }], parse: extractJsonFromText, label: 'exercise' });
    const result = parsed && sanitizeAiExercise(parsed, ids);
    if (!result) return json(502, { error: 'AI service unavailable, please try again' });
    await writeCache(key, parsed).catch((err) => console.warn('Cache write failed:', err.message));
    return json(200, { result });
  }
  // "Estimate now": the extras for foods that are already logged, in one call. Same daily limit as any lookup.
  if (kind === 'estimate') {
    const dishes = (Array.isArray(body?.dishes) ? body.dishes : []).slice(0, MAX_ESTIMATE).map((d) => clean(d, 80)).filter(Boolean);
    if (!dishes.length) return json(400, { error: 'Provide the foods' });
    const key = ['v4', 'estimate', dishes.join('|').toLowerCase()];
    try { const cached = await readCache(key); if (cached) return json(200, { result: cached, cached: true }); } catch (err) { console.warn('Cache read failed:', err.message); }
    let limited = null;
    try { limited = await consumeQuota({ uid, ip: context?.ip }); } catch (err) { console.error('Quota check failed, allowing request:', err.message); }
    if (limited) return json(429, { error: limited });
    const list = await generate({ parts: [{ text: estimatePrompt(dishes) }], parse: extractJsonFromText, label: 'estimate' });
    if (!Array.isArray(list)) return json(502, { error: 'AI service unavailable, please try again' });
    // One answer per food, in order; anything unusable is unknown (an empty object), never a made-up zero.
    const result = dishes.map((_, i) => { const o = cleanExtras(list[i] && typeof list[i] === 'object' ? list[i] : {}); return Object.fromEntries(EXTRA_KEYS.filter((k) => k in o).map((k) => [k, o[k]])); });
    await writeCache(key, result).catch((err) => console.warn('Cache write failed:', err.message));
    return json(200, { result });
  }
  // Up to 3 photos of the same meal; `image` is the older single-photo field.
  const images = (Array.isArray(body?.images) ? body.images : body?.image ? [body.image] : []).filter(Boolean);
  const dish = clean(body?.dish);
  const quantity = clean(body?.quantity, 10) || '1';
  const unit = clean(body?.unit, 20) || 'bowl';
  // A multi-food search sends the whole sentence plus the app's own split of it.
  const text = clean(body?.text, 300);
  const foods = (Array.isArray(body?.foods) ? body.foods : []).slice(0, MAX_ITEMS).map((f) => clean(f, 80)).filter(Boolean);

  if (!['suggestions', 'nutrition', 'items'].includes(kind)) return json(400, { error: 'Unknown kind' });
  if (kind !== 'items' && !dish && !images.length) return json(400, { error: 'Provide a dish or a photo' });
  if (kind === 'nutrition' && !dish) return json(400, { error: 'Provide a dish' });
  if (kind === 'items' && !text && !foods.length) return json(400, { error: 'Provide the meal text' });
  if (images.length > MAX_IMAGES) return json(400, { error: `Up to ${MAX_IMAGES} photos per search` });
  for (const image of images) {
    if (!ALLOWED_IMAGE_TYPES.includes(image?.mimeType)) return json(400, { error: 'Unsupported image type' });
    if (typeof image.data !== 'string' || image.data.length > MAX_IMAGE_BASE64) return json(413, { error: 'Photo too large' });
  }

  const serving = dish ? describeServing(quantity, unit, dish) : '';
  const prompt = kind === 'items' ? itemsPrompt(text || foods.join(', '), foods)
    : kind === 'nutrition' ? nutritionPrompt(serving)
    : suggestionsPrompt(dish, serving);
  const parts = [{ text: prompt }];
  if (kind === 'suggestions') {
    for (const image of images) parts.push({ inlineData: { data: image.data, mimeType: image.mimeType } });
  }

  // Same text lookup -> same answer for everyone, and no extra Gemini call.
  // Suggestions carry per-100 g data, so they're cached by dish alone and the
  // app rescales them for any amount. Bump the version when prompts change.
  const cacheParts = images.length ? null
    : kind === 'items' ? ['v4', kind, (text || foods.join(', ')).toLowerCase()]
    : kind === 'suggestions' ? ['v4', kind, dish.toLowerCase()]
    : ['v4', kind, dish, quantity, unit];
  if (cacheParts) {
    try {
      const cached = await readCache(cacheParts);
      if (cached) return json(200, { result: cached, cached: true });
    } catch (err) {
      console.warn('Cache read failed:', err.message);
    }
  }

  let blocked = null;
  try {
    blocked = await consumeQuota({ uid, ip: context?.ip });
  } catch (err) {
    console.error('Quota check failed, allowing request:', err.message);
  }
  if (blocked) return json(429, { error: blocked });

  const parsed = await generate({ parts, parse: extractJsonFromText, label: kind });
  if (!parsed) return json(502, { error: 'AI service unavailable, please try again' });
  let result = parsed;
  if (kind === 'nutrition' && parsed && typeof parsed === 'object' && !Array.isArray(parsed)) result = cleanExtras(parsed);
  if (kind === 'items' && Array.isArray(parsed)) {
    // Each food carries its own amount, so it can be logged as its own entry.
    result = parsed.slice(0, MAX_ITEMS).map(({ per100g, unitGrams, defaultUnit, quantity: q, unit: u, ...rest }) => ({
      ...rest,
      baseQuantity: Number(q) > 0 ? Number(q) : 1,
      baseUnit: clean(u, 20) || 'bowl',
      ...cleanPortionData({ per100g, unitGrams, defaultUnit }),
    })).map(withCleanExtras);
    await catalogPut(result).catch((err) => console.warn('Catalogue write failed:', err.message));
  }
  if (kind === 'suggestions' && Array.isArray(parsed)) {
    // Record the serving these numbers are for, keep only valid portion data,
    // and add the dishes to the shared catalogue.
    const baseQuantity = Number(quantity) || 1;
    result = parsed.map(({ per100g, unitGrams, defaultUnit, ...rest }) => ({
      ...rest, baseQuantity, baseUnit: unit, ...cleanPortionData({ per100g, unitGrams, defaultUnit }),
    })).map(withCleanExtras);
    await catalogPut(result).catch((err) => console.warn('Catalogue write failed:', err.message));
  }
  if (cacheParts) await writeCache(cacheParts, result).catch((err) => console.warn('Cache write failed:', err.message));
  return json(200, { result });
};
