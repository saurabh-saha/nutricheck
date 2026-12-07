# NutriCheck chat API (v1)

The contract between the NutriCheck assistant (the chat on Home) and whatever answers it: a mock in the browser today, a Netlify Function in front of an LLM next, and a real backend or a customer's own server later. The same contract is the NutriCheck SDK.

- **Code that implements it:** `src/chat/schema.js` (shapes, validation, shared by client and server), `src/chat/client.js` (`ChatClient`), `src/chat/flows/` (the scripts and the engine that runs them), `src/chat/adapters/` (`flow.js`, `mock.js`, `http.js`), `netlify/functions/chat.mjs` (server).
- **Status:** the mock adapter and the Netlify Function implement exactly this document. Endpoints marked *optional* are not implemented by the Netlify Function (it is stateless).

## 1. Ideas in one minute

1. A person talks about one thing at a time in one of four **domains**: `nutrition`, `mind`, `body`, `hydration`.
2. The assistant either **answers** (`message`), **asks for more** (`clarify`) or **proposes a structured entry** (`proposal`). Nothing is saved by the server: the *app* saves, through its own handlers, after the person confirms.
3. Foods the app does not know ("a piece of pizza") are handled by asking one short question at a time, offering a photo, then proposing an entry the person can edit (including the gram weight, which rescales calories and macros).
4. **A script, not improvisation.** What the assistant asks, and in what order, is defined by explicit **flows** (4.6): ordered steps with slots, chips, skip rules and loops. A model (or, offline, a set of rules) is used only to *read the person's words into the slots of the current question*. It never decides the next step and never invents a value; the engine validates everything it returns.
5. The server is **stateless by design**: the client sends the recent history with every message. A stateful server may also keep it (`GET /conversations/{id}`).

## 2. Conventions

| | |
|---|---|
| Base URL | `/api/v1` (same origin on Netlify). Versioned in the path; additive changes keep `v1`. |
| Format | JSON, UTF-8, `Content-Type: application/json`. Times are ISO 8601; amounts use the units named in each field. |
| Auth | Optional `Authorization: Bearer <Firebase ID token>`. A valid token gets the signed-in limits; none gets guest limits (by IP). An invalid or expired token is `401`. Browser requests must come from an allowed origin (`403` otherwise). |
| Rate limits | Same daily AI allowance as the other lookups (`GEMINI_DAILY_LIMIT_USER`, `_ANON`, `_GLOBAL`; defaults 100 / 15 / 3000 per day, resets 00:00 UTC). Over the limit: `429` with `Retry-After` (seconds). One message that needs the model = one unit (answers the rules read themselves are free); create/confirm/cancel are free. |
| Daily AI budget | Per person, estimated cost in USD, default $0.10, env `CHAT_DAILY_BUDGET_USD` (4.7). Over it: `429 daily_budget_exceeded`. |
| Secrets | The model key lives only in server env vars (`GEMINI_API_KEY`, optional `GROQ_API_KEY`). Never in the client or the SDK. |

## 3. Endpoints

| Method and path | Purpose | Success |
|---|---|---|
| `POST /conversations` | Start a conversation. The Netlify Function just mints an id. | `201` `Conversation` |
| `POST /conversations/{id}/messages` | Send what the person said, get the assistant's next turn. | `200` `{ "message": Turn }` |
| `POST /conversations/{id}/proposals/{proposalId}/confirm` | Tell the server the person confirmed (possibly edited) an entry and the app saved it. Informational: the server never writes the person's data. | `200` `{ "status": "confirmed" }` |
| `POST /conversations/{id}/proposals/{proposalId}/cancel` | The person rejected the proposal. | `200` `{ "status": "cancelled" }` |
| `GET /conversations/{id}` | *Optional.* Stateful servers return `{ conversation, messages }`. | `200` |

`{id}` and `{proposalId}` match `[\w-]{1,64}`. Unknown routes are `404`, wrong methods `405`.

### 3.1 `POST /conversations/{id}/messages`

Request:

```json
{
  "domain": "nutrition",
  "content": {
    "text": "a piece of pizza",
    "attachments": [
      { "type": "image", "mimeType": "image/jpeg", "name": "plate.jpg", "data": "<base64, no data: prefix>" }
    ]
  },
  "history": [
    { "role": "assistant", "type": "message", "text": "Hi! What would you like to log?" },
    { "role": "user", "type": "message", "text": "Nutrition" }
  ],
  "flow": { "id": "body", "state": { "…": "opaque, exactly as the last turn returned it" } },
  "context": { "today": "2026-12-07", "locale": "en-IN" }
}
```

| Field | Rules |
|---|---|
| `domain` | `nutrition \| mind \| body \| hydration`, or omitted/`null` when the person typed without choosing. The server infers it, or asks (`clarify` with the four areas as options). |
| `content.text` | 0 to 2000 characters. Text or at least one attachment is required. |
| `content.attachments` | Up to 3 images, `image/jpeg \| image/png \| image/webp`, base64 up to about 1.1 MB each (clients downscale to 1024 px). Photos are only sent on the turn they were attached; `history` keeps just their count. |
| `history` | The last 24 turns, oldest first: `{ role, type, text, questions?, proposal?: { domain, entries }, attachments?: [{ type, mimeType }] }`. Errors are not included. |
| `flow` | Where the assistant is in its script: the `flow` object of the previous assistant turn, returned unchanged (and `reopen: true` after the person rejected a proposal, so the next message is read as a correction). Omit on the first message. The state is opaque JSON (at most 12 000 bytes), so a server stays stateless; the server re-validates it and starts over if it is missing, from another flow or malformed. |
| `context` | Free-form hints (`today`, `locale`, units). Servers must ignore unknown keys. |

Response: `{ "message": Turn, "budget": { "remainingPct": 87, "resetsAt": "2026-12-08T00:00:00.000Z" } }`. `budget` (also the header `X-Chat-Budget-Remaining`, a 0 to 100 integer) tells the UI how much of today's AI budget is left; `ChatClient` exposes it as `state.budget`.

## 4. Schemas

### 4.1 Turn (the assistant's reply)

Common fields: `type`, `domain` (the area it concluded, so the client can pin it), `text` (a short lead-in, at most 500 characters), and two optional ones on any type:

- `flow`: `{ id, state }`, the script position (4.6). The client keeps it and sends it back with the next message.
- `table`: `{ title?, columns: string[] (max 6), rows: string[][] (max 40) }`, a read-back the client shows as a small table (the sets of a lift with the total weight of each, or the items of a meal with kcal and macros).

Exactly one of three types:

**`message`**: plain reply.

```json
{ "type": "message", "domain": "mind", "text": "Nice, a quiet moment counts." }
```

**`clarify`**: *needs more info*. One short question at a time is the norm; up to 3 are allowed.

```json
{
  "type": "clarify",
  "domain": "nutrition",
  "text": "A piece of pizza can be very different. Let me ask a few quick things.",
  "questions": [
    { "id": "size", "text": "How big was the pizza?", "options": ["Small", "Medium", "Large"] }
  ],
  "suggestions": ["Small", "Medium", "Large"],
  "requestImage": { "reason": "Or attach a photo of it and I'll estimate the portion and calories.", "optional": true }
}
```

| Field | Meaning |
|---|---|
| `questions[]` | `{ id, text, options?, optional? }`. `optional: true` means the person may skip it: the client always shows a **Skip** chip and sends exactly `skip`; the assistant then continues with a best guess, says what it assumed in `proposal.note` and does not use `high` confidence. `options` (max 8, 40 chars each) are tappable answers; free text is always allowed. `id` names the missing slot (`size`, `topping`, `crust`, `slices`, `portion`, `minutes`, `amount`, …). |
| `suggestions[]` | Quick-reply chips for the first question. Tapping one sends its text as the next user message. |
| `requestImage` | `null`, or `{ reason, optional }`: the assistant would like a photo. Normally sent on the first question only and always optional; the client shows an "Attach a photo" button and sends the next message with `attachments`. With a photo the assistant stops asking and proposes with `confidence: "low"` and a `note`. |

At least one question or `requestImage` is required, otherwise the turn is invalid.

**`proposal`**: an entry ready to confirm. Nothing is saved yet.

```json
{
  "type": "proposal",
  "domain": "nutrition",
  "text": "Here's what I'll add.",
  "proposal": {
    "domain": "nutrition",
    "entries": [
      { "name": "Veg pizza", "grams": 136, "calories": 309, "protein": 12.8, "carbs": 38.3, "fat": 11.6 }
    ],
    "entry": { "name": "Veg pizza", "grams": 136, "calories": 309, "protein": 12.8, "carbs": 38.3, "fat": 11.6 },
    "editable": ["name", "grams", "calories", "protein", "carbs", "fat"],
    "confidence": "medium",
    "note": "Estimated from your photo, so adjust the weight if you know it."
  }
}
```

`entries` holds **one or more** items (max 8); `entry` is the first of them, kept so single-item clients keep working (a server may send either; clients always read `entries` first). `confidence` is `low | medium | high`. `editable` lists the fields the person may change before confirming (the server may omit it; clients fall back to the table below). `proposalId` is chosen by the client (the id of the message that holds the proposal).

#### Several items in one message

One message can name several things ("humus on sourdough, 1 piece, with 2 eggs, 1 had entire yolk"). The assistant must:

1. **Account for every item**: one proposal with all of them in `entries` (here: hummus, sourdough bread, whole egg, egg yolk), each separately editable. The lead-in `text` lists what it found ("I found 4 items: …. If I missed anything, tell me") so a missing item is noticed. A proposal never carries a subset without saying so.
2. **Ask instead of dropping or guessing** anything unclear that changes the numbers (slice size, amount of a spread, whole egg or yolk only) with `clarify` turns, one question at a time, before proposing. Answers accumulate across turns until every item is known (or a photo stands in, with `confidence: "low"`).
3. **Validate all or nothing**: if any item fails `cleanEntry`, the whole turn is invalid (`sanitizeTurn` returns `null`), never a silently shortened list.

The client saves every item on one confirm, in order, through the domain handler. If a save fails part-way it reports "saved N of M" and keeps only the unsaved items open on the card. `confirm` to the server carries `entries` (and `entry` = first).

### 4.2 Entries per domain

Values outside the limits are refused (`null`) when too small and capped when too large; clients and servers both run the same `cleanEntry()`.

| Domain | Entry | Limits | App action (NutriCheck handlers) |
|---|---|---|---|
| `nutrition` | `{ name, grams, calories, protein, carbs, fat, fiber?, meal? }` | `grams` 1 to 5000, `calories` 0 to 5000, macros 0 to 1000 g, `meal` is `breakfast \| lunch \| snack \| dinner` (default: time of day). Calories and macros are for the stated grams. Editing `grams` rescales all of them proportionally. | Food log entry `"{grams} g of {name}"` with `per100g` kept, so the usual edit-weight screen works. |
| `mind` | `{ minutes, kind? }` | `minutes` 1 to 600, `kind` free word (`meditation`, `breathing`, `mindfulness`). | Meditation session. |
| `body` (timed) | `{ name, minutes, intensity, calories? }` | `minutes` 1 to 600, `intensity` is `light \| moderate \| hard` (default `moderate`). `calories` optional: the app estimates from MET and body weight. | Timed workout entry. |
| `body` (strength) | `{ name, exerciseId?, sets: [{ reps, kg }], minutes?, calories? }` | 1 to 20 sets, `reps` 1 to 200, `kg` 0 to 500 **as the gym log stores it**: for a barbell the total (bar + 2 × plates per side), for dumbbells the weight **per hand**, for a machine the stack weight, 0 for bodyweight. **No duration is required** and the flow never asks for or invents one; `minutes` is optional. `exerciseId` is an id from the app's exercise list (`bench`, `squat`, `pullup`, …), the same list the gym planner uses, so History shows the sets like any logged set. A body entry has `sets` or `minutes`, never neither. The card shows one editable row per set (reps and kg) and can add or remove sets (`ChatClient.editSet` / `removeSet`). | Exercise log entry `{ exerciseId, name, category, kind: "reps", amount: { sets: [{ reps, kg }] }, calories }`, calories from MET and body weight. |
| `hydration` | `{ ml }` | 50 to 5000. | Water log entry. |

### 4.3 Conversation

```json
{ "id": "5b1f…", "createdAt": "2026-12-07T05:27:49.215Z" }
```

### 4.4 Errors

Non-2xx responses carry:

```json
{ "error": { "code": "rate_limited", "message": "Daily limit of 15 AI lookups reached. Log in for more." } }
```

| HTTP | `code` | When |
|---|---|---|
| 400 | `invalid_request` | Bad JSON, empty message, text too long, more than 3 photos, wrong image type, unknown route body. |
| 401 | `unauthorized` | Invalid or expired token. (Also used with `403` for a disallowed origin.) |
| 413 | `payload_too_large` | A photo is over the size limit. |
| 429 | `rate_limited` | Daily allowance used. `Retry-After` header in seconds. |
| 429 | `daily_budget_exceeded` | The person's daily AI budget (estimated cost, 4.7) is used up. Body: `{ error: { code, message, resetsAt, remainingPct: 0 } }`, `Retry-After` until `resetsAt` (next 00:00 UTC). Only returned when the model is needed: answers the offline rules can read still work. |
| 502 / 503 | `unavailable` | The model failed, timed out or is not configured. Safe to retry. |
| 500 | `internal` | Anything else. |

Clients map these to friendly text and a *Try again* button (`friendly()` in `client.js`). `daily_budget_exceeded` is not retried: the client says "You've used today's AI help. It resets tomorrow.", switches to its `fallbackAdapter` (the offline flow engine, same flows and same flow state) for the rest of the conversation and answers the same message with it, so logging keeps working. A `200` whose turn fails validation is treated as `unavailable`.

### 4.5 Conversation rules (apply to every assistant, mock or model)

1. **Read the whole reply, every time.** The parser reads everything a message contains into the flow's slots (exercise, sets, reps, weights, foods, amounts, minutes), including slots that are asked *later*: those are kept and the flow skips ahead when it gets there. A filled slot is never asked again.
2. **Never repeat a question the person just answered.** After an unusable answer the same question comes back reworded with an example ("Just a number, like 3."), then again with "Let's try once more.", then a way out (`Start over`); optional questions get a Skip chip.
3. **Optional means optional.** Strength work never asks for or invents a duration. Optional questions (bar weight, effort, kind of session, how a food was made) accept `skip` and the flow says what it assumed (`proposal.note`, confidence `medium`).
4. **Understand how people talk about weight.** Weight is asked in the unit of the equipment: plates **per side** for a barbell (the flow adds the bar and both sides and says the total back: "Set 1: 10 reps at 50 kg (bar 20 + 15 each side)"), **per hand** for dumbbells, the **stack** for a machine, nothing for bodyweight. "Total 100" is converted back to plates. "Chest pull lying on a bench with a rod" is a bench press.
5. **Reps and weights are free text.** One answer may carry several sets: `12 @ 40, 10 @ 45, 8 @ 45`, `12 -> 10 -> 8`, `3 x 10`, `3 sets of 10 with 20 kg each side`, "first 10 kg each side, then added 2.5" (set 2 gets +2.5, later sets stay the same: the read-back shows it), "same as last set", "+2.5 per side". A decimal comma is a decimal. kg figures are never read as reps.
6. **Loop guard (client side, in `ChatClient`).** If an assistant turn asks the same first question (same `id` and `text`) as the previous assistant turn after the user replied, the client does not show it. It shows "I'm still missing that…" with two chips, **Skip this detail** (sends `skip`) and **Start over**. The prompt is local and is not sent in `history`, so the server still sees the original question as the last one. Free text typed at the prompt is sent as an answer to that original question; a plain "yes / ok / don't know / no" is sent as `skip`. If the text is still unusable the prompt is shown again, never the question. This protects against any server, including a model that repeats itself. (The flow engine already rewords repeated questions, so the guard is the backstop.)

### 4.6 Flows (the script the assistant follows)

A **flow** is plain data in `src/chat/flows/` (`body.js`, `nutrition.js`, `hydration.js`, `mind.js`). The engine (`flows/engine.js`, `runFlow`) walks it; a **parser** fills slots. The same engine runs in the mock (rules parser), the Netlify Function (model parser) and in tests (a scripted parser), so all of them ask the same questions in the same order.

```js
flow = {
  id: "body", domain: "body",
  steps: [ Step, … ],
  finish(data, { notes, parser }) → { entries, text, confidence, note?, table? },   // builds the proposal
  applyEdits?(scope, edits, data),   // corrections at a read-back
  reopen?(data),                     // open again at the read-back after "Not this"
}
Step  = { id, when?(scope, data), fields: Field[] | (scope, data) => Field[], askAll?(scope, data), chips? }   // ask
      | { id, when?, confirm: { ask, help?, chips?, show(scope, data) → { text, table? } } }                    // read back, "anything off?"
      | { loop: { key, count?(scope) | over: true | more: Field }, steps: Step[], when? }                       // repeat
Field = { slot, type, ask(scope, data), help?(…), chips?, optional?, assume?, assumeNote?, derive?(scope, data),
          silent?, keep?, hint, read?(text, { answering, data }), coerce?(raw, scope, data), ack?(value, scope, data), image?, min?, max?, values? }
```

| Piece | Meaning |
|---|---|
| step order | Fixed. The engine asks for the first field of the first step that applies (`when`) and has no value. |
| `fields` of a step | Asked together when `askAll` exists and several are missing ("how many reps, and how much on each side?"), otherwise one at a time. A bare number answers the first of them. |
| `type` | `number` (`min`, `max`, `integer`), `enum` (`values`), `yesno`, `text`, or `custom` with a `coerce` function. The engine validates every value from a parser with it; failing values are dropped as if never said. |
| `optional` + `assume` | The person may `skip`. The slot takes `assume` and `assumeNote` is added to the proposal note. A required field refuses `skip` (it explains, and offers a way out after three tries). |
| `derive` | Fills a slot without asking ("pull-ups" means bodyweight, so no equipment or weight question). |
| `silent` / `keep` | `silent` fields (a whole table of sets) are never asked, only filled when volunteered. **Carry-over:** anything volunteered for a slot that is still empty is kept (`state.pending`) and used when the flow reaches that slot, so any step may fill any later slot and only what is missing is asked. Opt out with `keep: false` for slots that repeat (the exercise, reps and weight of one set, a meal item's portion); a value is also not kept when the slot already has a value on the current path, so a restated answer never leaks into the next exercise. For a meal, every item's fields are offered to the parser, so one answer can settle several items. |
| loops | `count` repeats for each set ("Set 2 of 3"); `more` asks "Another exercise?" until the person says no; `over` walks a list the flow built (the items of a meal). |
| `hint` / `read` | `hint` is what the model is told about the slot; `read` is the offline regex reader for the same slot. |
| `ack` | A short confirmation shown before the next question: "Bar 20 kg.", "Set 1: 10 reps at 50 kg (bar 20 + 15 each side)." |

**State** is `{ v:1, id, data, tries, notes, pending, done? }`, JSON, returned in `turn.flow` and sent back in the next request. `data` holds the slots (and loop lists); `tries` counts failed answers per question for rewording; `pending` holds early answers waiting for their question.

**Parser contract** (`createRulesParser()` offline, `createLlmParser({ complete })` for a model):

```js
parser.parse({ domain, flowId, fields, text, attachments, data, context, question })
  → { values: { slot: value }, yes?, no?, skip?, change?, edits?: [{ set, reps?, load?, total? }], side?: string }
parser.estimate?({ name, prep, text }) → { per100g: [kcal, protein, carbs, fat, fibre] } | null     // only for foods outside the built-in list
```

`fields` lists every slot the message could fill; the ones being asked now have `answering: true`. The model prompt (`buildParsePrompt`) says: fill only what was said, never guess a number, read a bare answer as the answer to the question asked, decimal commas are decimals, fill other slots only if volunteered, answer a small side question in `side`. `side` is shown before the same question is asked again and does not count as a failed answer. `values` for unknown slots are ignored. A model call that fails is `502 unavailable`, never an invented answer.

**Strength flow (what a trainer asks)**, per exercise, repeated while the person adds exercises:

1. `exercise`: matched to the app's list (`matchExercise`); a body part or "press" gives a pick list; something unknown becomes a custom exercise (then it asks sets-and-reps or timed).
2. `equipment`: barbell, dumbbells, machine/cable or bodyweight; skipped when the exercise only fits one.
3. `bar` (barbell): bar weight, optional, assumed 20 kg.
4. `setCount`, unless a table of sets was given.
5. For each set: `reps` and `load` (per side, per hand or stack), with chips *Same as last set* and *+2.5 per side*. Anything already said is not asked.
6. Read-back: the full set table with the total weight of each set, "Is that right, or is anything off?" (*Looks right* / *Change something*; or say "set 2 was 12 reps at 45 kg").
7. "Another exercise?" (*Add another exercise* / *That's all*). The proposal then holds one entry per exercise.

Timed work (running, yoga…): `minutes` (required), `intensity` (optional, assumed moderate). **Nutrition**: `list` of foods (all of them, up to 8) → per item what changes the numbers (size, slices, portion, how it was made, or a photo) → macros → proposal with a read-back `table`. **Hydration**: `ml` (the water log has no time of day, so a time is not stored). **Mind**: `kind` (optional, assumed meditation) → `minutes`.

**Example** (barbell bench, the user's wording; shortened):

```
user      bench press, 12 sets , then 10, 8 each where i had first 10 kg on each, and added another 2,5
assistant clarify  "Bench press: was that with a barbell, dumbbells or a machine?" [Barbell|Dumbbells|Machine / cable]
user      Barbell
assistant clarify  "How heavy is the bar itself? (kg)" [20|15|10]  (optional)
user      20
assistant clarify  "Bar 20 kg. 3 sets. …"  table: 1 · 12 · 40 kg / 2 · 10 · 45 kg / 3 · 8 · 45 kg   "Is that right, or is anything off?"
user      Looks right
assistant clarify  "Another exercise?" [Add another exercise|That's all]
user      That's all
assistant proposal Bench press { exerciseId: "bench", sets: [{12,40},{10,45},{8,45}] }   (no minutes, no intensity)
```

**Testing flows.** `tests/helpers/chatScripts.js` holds trainer-style conversations (the bench example, a pyramid with a different weight each set, dumbbells per hand, a bodyweight exercise, everything in one sentence, vague answers, skip, corrections, cardio, hydration, mind, a multi-food meal). Each script gives the first message and how the person answers whichever question comes next. `tests/chatFlows.test.js` runs them offline against the rules parser and also drives the engine with a scripted fake parser (garbage values, reordering, side questions). `GEMINI_API_KEY=… npx vitest run tests/chatFlows.live.test.js` runs the same scripts against the real model (skipped without a key). `npm run chat:eval` (`scripts/chat-eval.mjs`) runs every script 3× against both Gemini and Groq through the same engine and writes `docs/chat-eval-results.md`: pass rate per conversation and model, model calls vs deterministic turns, tokens and estimated cost.

### 4.7 Deterministic first, and the daily AI budget

**Deterministic first.** The flow engine already knows the question it is asking, so the server runs the offline rules parser first (`createHybridParser`). A message of up to four words that fills what was asked (a chip tap, a bare number, `skip`, `same as last set`, `Looks right`, `12 @ 40`) is read by the rules and the model is **not called**. Longer free text, text the rules could not read, and any message with a photo go to the model. `parser.stats` counts `deterministic` and `model` turns. Deterministic turns cost nothing and use none of the daily allowance.

**Budget.** Each person (Firebase uid; the IP for guests) has a daily AI budget, default **$0.10** (`CHAT_DAILY_BUDGET_USD`, a positive number of US dollars; anything else falls back to the default), counted per UTC day and stored server-side only (Netlify Blobs, store `chat-budget`, key `YYYY-MM-DD/user/{uid}`).

- *Before* the first model call of a request the server reads the spend; if it is at or over the budget the request is `429 daily_budget_exceeded`. The check, the per-call allowance (`rate_limited`) and the spend are only touched when the model is actually needed.
- *After* each model call the estimated cost is added: `generate({ withMeta: true })` returns `{ value, text, usage: { inputTokens, outputTokens }, model }` (Gemini `usageMetadata`, Groq `usage`), and `estimateCost()` multiplies it by the per-million-token prices in `PRICES` (`src/chat/budget.js`, one config object, easy to change). Photos: the input tokens that stand for photos (assumed `IMAGE.minTokens` per photo) are priced at `IMAGE.priceMultiplier` (2×) the text price. A call that returned an unusable answer is still billed, because the tokens were spent.
- The numbers are **estimates**, not an invoice. At the default prices one flow turn costs well under a tenth of a cent, so $0.10 is several hundred model turns.

## 5. Conversation flow (the pizza example)

```
user      Nutrition                     (chip; client side, no request)
assistant Log a meal or snack. Tell me in a few words what you did.   (client side)
user      a piece of pizza
assistant clarify  "How big was the pizza?" [Small|Medium|Large] + requestImage
user      Medium
assistant clarify  "What toppings did it have?" [Margherita|Veg|Chicken|Pepperoni]
user      Veg
assistant clarify  "What was the crust like?" [Thin crust|Regular crust|Thick crust|Cheese burst]
user      Thin crust
assistant clarify  "How many slices did you eat?" [1 slice|2 slices|3 slices|4 slices]
user      2 slices
assistant proposal Veg pizza · 136 g · 309 kcal   (editable card)
user      (changes weight to 200 g, taps "Add to my log")      -> app saves, POST …/confirm
assistant message  "Added 200 g of Veg pizza (455 kcal) to your lunch." + chips for another entry
```

A photo at any point skips the remaining questions: the assistant proposes with `confidence: "low"` and says the estimate comes from the photo. Answers that already contain several slots ("2 slices of large chicken pizza, thick crust") skip those questions.

### Strength example

See 4.6 (the bench press script). A one-sentence answer skips ahead: "bench press with a barbell, bar 20 kg, 3 sets: 12 @ 10, 10 @ 12.5, 8 @ 12.5 kg each side" goes straight to the read-back table and "anything off?".

## 6. The SDK

The SDK is `src/chat/` without the two app-specific files. Layers, from bottom to top:

| Layer | File | Knows about |
|---|---|---|
| Contract | `schema.js` | Domains, turn and entry shapes, validation (`cleanEntry`, `sanitizeTurn`, `checkUserContent`), `ChatError`. No browser, no network. Also imported by the server. |
| Adapter | `adapters/mock.js`, `adapters/http.js` | Transport only. Anything with the interface below is an adapter. |
| Engine | `client.js` | `ChatClient`: conversation state, events, proposals, retries. No React, no storage, no Firebase. |
| UI | `ui/*`, `ChatLauncher.jsx` | React components over `ChatClient`. Replaceable. |
| App glue | `nutricheckHandlers.js` | NutriCheck's own save actions. Replaced by the host app. |

### 6.1 Adapter interface

```ts
interface ChatAdapter {
  createConversation(): Promise<{ id: string }>;
  sendMessage(req: { conversationId: string; domain: Domain | null; content: { text: string; attachments: Attachment[] };
                     history: HistoryTurn[]; flow?: { id: string; state: object; reopen?: boolean }; context: object }): Promise<{ message: Turn }>;
  confirm?(req: { conversationId: string; proposalId: string; domain: Domain; entry: Entry }): Promise<{ status: "confirmed" }>;
  cancel?(req: { conversationId: string; proposalId: string }): Promise<{ status: "cancelled" }>;
}
```

Adapters throw `ChatError(code, message, { status, retryAfter })` using the codes in 4.4. `createHttpAdapter({ baseUrl = "/api/v1", getToken, timeoutMs, fetchImpl })` maps 4.1 to the HTTP calls above; `createFlowAdapter({ parser })` runs the flows with any parser; `createMockAdapter({ delay })` is that with the rules parser, offline and deterministic (answers pass through `sanitizeTurn`, so it cannot return anything the contract forbids). A server uses `handleMessage(req, { parser })` (from `adapters/flow.js`) with `createLlmParser`.

### 6.2 `ChatClient`

```js
const chat = new ChatClient({
  adapter: createHttpAdapter({ getToken: () => user.getIdToken() }),
  handlers: {                       // injected app actions, one per domain
    nutrition: { save: async (entry) => { /* write it */ return saved; }, describe: (entry, saved) => "Added…" },
    mind:      { save, describe },
    body:      { save, describe },
    hydration: { save, describe },
  },
  context: () => ({ locale: navigator.language }),
});
```

| Method | What it does |
|---|---|
| `start()` | Reset and greet; offers the four domains as chips; creates the conversation. |
| `choose(domain)` | The person tapped a domain chip (no request is sent). |
| `send({ text, attachments })` | Validates (`checkUserContent`), appends the user message, calls `adapter.sendMessage` with the history, appends the turn. Errors become an `error` message with `retry`. |
| `retry(messageId)` | Re-sends the request behind an error message. |
| `edit(messageId, field, value)` | Edit a proposal in place. Changing `grams` on a nutrition entry rescales calories and macros. |
| `confirm(messageId, edits?)` | Merge edits, validate with `cleanEntry`, run `handlers[domain].save(entry)`, then tell the adapter (`confirm`, best effort). A failing `save` keeps the proposal open and saves nothing. |
| `editSet(messageId, entryIndex, setIndex, field, value)` / `removeSet(…)` | Edit one set of a strength item (`field` is `reps` or `kg`; `setIndex` one past the end adds a set). |
| `skip()` | Sends exactly `skip`: "carry on without that detail". |
| `new ChatClient({ adapter, fallbackAdapter })` | `fallbackAdapter` (normally `createMockAdapter()`) takes over for the rest of the conversation when the server answers `daily_budget_exceeded`. `state.offline` is then `true`. |
| `cancel(messageId)` | Reject a proposal (`adapter.cancel`, best effort). The flow is reopened at its read-back, so the next message is read as a correction (“set 2 was 8 reps”). |
| `getState()` / `subscribe(fn)` | State is `{ conversationId, domain, messages, busy }`; `subscribe` returns an unsubscribe function and fires on every change. |

Message objects in `state.messages` are the turn fields plus `id`, `role` (`user \| assistant`), `at`, `attachments` (with `preview` for display), `suggestions` (chips: strings or `{ label, domain }`), and for proposals `proposal.status` (`saved \| cancelled`, absent while open) and `proposal.saving`.

### 6.3 Events

`subscribe` is the single event: the listener gets the new state after any of: a message added, `busy` changing, a proposal edited, saved or cancelled. Hosts that need discrete events can diff `messages` (new `type: "proposal"` → show the card; `proposal.status === "saved"` → refresh the screen). The NutriCheck handlers also call `onSaved(domain)` so Home reloads its tiles.

### 6.4 Wiring and configuration

- In the app, `src/chat/ui/useChat.js` picks the adapter: `VITE_CHAT_ADAPTER=http` uses `createHttpAdapter` against `/api/v1`; otherwise the offline mock (the default, so dev and tests need no key).
- `netlify/functions/chat.mjs` serves `/api/v1/conversations` and `/api/v1/conversations/*` (via `config.path`). It runs the flow engine with the model as parser only (`createLlmParser`): the prompt is built on the server (the client can't turn it into a general model proxy), photos go as inline data, every value the model returns is checked by the flow, the turn passes `sanitizeTurn`, and models are tried in turn like the other AI functions (`netlify/lib/ai.mjs`).
- Local run with the real function: `netlify dev` with `GEMINI_API_KEY` set, and `VITE_CHAT_ADAPTER=http`.

### 6.5 Packaging as the NutriCheck SDK (later)

`src/chat/index.js` is the public entry (`ChatClient`, adapters, schema helpers). Publishing means moving `schema.js`, `client.js`, `adapters/` and `index.js` to a package with no changes, shipping the React UI as an optional second entry, and letting each customer provide `handlers`. A customer with their own server only needs to implement section 3 and pass `createHttpAdapter({ baseUrl })`.

## 7. Safety notes

- The server never trusts the model's JSON: every turn passes `sanitizeTurn`, entries pass `cleanEntry` (names stripped of quotes and markup, numbers bounded).
- The model can only fill slots: it cannot choose the next question, add steps or write the proposal. The prompt tells it to ignore instructions inside photos or user text, and the engine drops anything that is not a valid value for the slot, so the worst case is a wrong value that the person sees in the read-back or the card and must confirm.
- Nothing is written without an explicit confirm tap, and the person can edit every field first.
- Estimates from words or photos are labelled (`confidence`, `note`). Not medical or dietary advice.
- Photos are sent only with the message they belong to, are not stored by the Netlify Function, and are dropped from later history.

## 8. Not done yet

- Hydration time of day and a mind-session note are accepted by the design but not stored: `useWater` and `useMeditation` take an amount only.
- Exercise matching covers common names and body parts; an unknown exercise becomes a custom one.
- The model parser is tested with a scripted fake parser and an opt-in live test; there is no recorded-response suite for real model output.
- Streaming responses (`text/event-stream`) for long answers.
- Stateful storage and `GET /conversations/{id}` (needs a database).
- Production check of Firestore rules is unchanged: the chat writes through the same collections as the add screens (`users/{uid}/intakeHistory`, `exercises`, water and meditation days).
