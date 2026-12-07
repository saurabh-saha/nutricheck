# NutriCheck chat API (v1)

The contract between the NutriCheck assistant (the chat on Home) and whatever answers it: a mock in the browser today, a Netlify Function in front of an LLM next, and a real backend or a customer's own server later. The same contract is the NutriCheck SDK.

- **Code that implements it:** `src/chat/schema.js` (shapes, validation, shared by client and server), `src/chat/client.js` (`ChatClient`), `src/chat/adapters/mock.js` and `http.js`, `netlify/functions/chat.mjs` (server).
- **Status:** the mock adapter and the Netlify Function implement exactly this document. Endpoints marked *optional* are not implemented by the Netlify Function (it is stateless).

## 1. Ideas in one minute

1. A person talks about one thing at a time in one of four **domains**: `nutrition`, `mind`, `body`, `hydration`.
2. The assistant either **answers** (`message`), **asks for more** (`clarify`) or **proposes a structured entry** (`proposal`). Nothing is saved by the server: the *app* saves, through its own handlers, after the person confirms.
3. Foods the app does not know ("a piece of pizza") are handled by asking one short question at a time, offering a photo, then proposing an entry the person can edit (including the gram weight, which rescales calories and macros).
4. The server is **stateless by design**: the client sends the recent history with every message. A stateful server may also keep it (`GET /conversations/{id}`).

## 2. Conventions

| | |
|---|---|
| Base URL | `/api/v1` (same origin on Netlify). Versioned in the path; additive changes keep `v1`. |
| Format | JSON, UTF-8, `Content-Type: application/json`. Times are ISO 8601; amounts use the units named in each field. |
| Auth | Optional `Authorization: Bearer <Firebase ID token>`. A valid token gets the signed-in limits; none gets guest limits (by IP). An invalid or expired token is `401`. Browser requests must come from an allowed origin (`403` otherwise). |
| Rate limits | Same daily AI allowance as the other lookups (`GEMINI_DAILY_LIMIT_USER`, `_ANON`, `_GLOBAL`; defaults 100 / 15 / 3000 per day, resets 00:00 UTC). Over the limit: `429` with `Retry-After` (seconds). One message = one unit; create/confirm/cancel are free. |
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
  "context": { "today": "2026-12-07", "locale": "en-IN" }
}
```

| Field | Rules |
|---|---|
| `domain` | `nutrition \| mind \| body \| hydration`, or omitted/`null` when the person typed without choosing. The server infers it, or asks (`clarify` with the four areas as options). |
| `content.text` | 0 to 2000 characters. Text or at least one attachment is required. |
| `content.attachments` | Up to 3 images, `image/jpeg \| image/png \| image/webp`, base64 up to about 1.1 MB each (clients downscale to 1024 px). Photos are only sent on the turn they were attached; `history` keeps just their count. |
| `history` | The last 24 turns, oldest first: `{ role, type, text, questions?, proposal?: { domain, entries }, attachments?: [{ type, mimeType }] }`. Errors are not included. |
| `context` | Free-form hints (`today`, `locale`, units). Servers must ignore unknown keys. |

Response: `{ "message": Turn }`.

## 4. Schemas

### 4.1 Turn (the assistant's reply)

Common fields: `type`, `domain` (the area it concluded, so the client can pin it), `text` (a short lead-in, at most 500 characters). Exactly one of three types:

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
| `body` (strength) | `{ name, exerciseId?, sets: [{ reps, kg }], minutes?, calories? }` | 1 to 20 sets, `reps` 1 to 200, `kg` 0 to 500 (**total** weight, bar and plates included). **No duration is required**; `minutes` is optional. `exerciseId` is a catalogue id (`bench`, `squat`, `deadlift`, …) so History shows it like any logged set. A body entry has `sets` or `minutes`, never neither. The card edits it as "N sets of the same reps and weight" (`editStrength`). | Exercise log entry with sets (calories from MET, load and body weight). |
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
| 502 / 503 | `unavailable` | The model failed, timed out or is not configured. Safe to retry. |
| 500 | `internal` | Anything else. |

Clients map these to friendly text and a *Try again* button (`friendly()` in `client.js`). A `200` whose turn fails validation is treated as `unavailable`.

### 4.5 Conversation rules (apply to every assistant, mock or model)

1. **Read the whole reply, every time.** A user may answer a different question than the one asked, or give several facts at once. Parse the reply for everything it contains (exercise, sets, reps, weight, duration, foods, amounts) and keep what was said earlier in the conversation. Never ask for something already given.
2. **Never repeat a question the person just answered.** If the answer was truly unusable, ask a different way (other options, free text) or offer to skip.
3. **Optional means optional.** Duration is never required for set-based strength work. Reps, spread amounts and similar details are `optional`. Nothing may block saving on a detail the person does not know.
4. **Understand how people talk about weight.** "Rod 20 kg and 15 kg on each side" is 50 kg (`barbellKg`; a bar that is not mentioned counts as the standard 20 kg). "Chest pull lying on a bench with a rod" is a bench press.
5. **Reps are free text.** One number per set at the same weight unless a weight is given per set: `12 -> 8`, `12,10,8`, `12-10-8`, `12 then 8`, `3x10`, `3 sets of 10`, `10 reps`, `12 @ 50kg, 8 @ 55kg` (`parseReps`). A bare number or list answers the reps question; kg figures are never read as reps.
6. **Loop guard (client side, in `ChatClient`).** If an assistant turn asks the same first question (same `id` and `text`) as the previous assistant turn after the user replied, the client does not show it. It shows "I'm still missing that…" with two chips, **Skip this detail** (sends `skip`) and **Start over**. The prompt is local and is not sent in `history`, so the server still sees the original question as the last one. Free text typed at the prompt is sent as an answer to that original question; a plain "yes / ok / don't know / no" is sent as `skip`. If the text is still unusable the prompt is shown again, never the question. This protects against any server, including a model that repeats itself.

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

```
user      i had chest
assistant clarify  "Which exercise was it?" [Bench press|Incline dumbbell press|Push-ups] (optional, Skip chip)
user      did not see time i did 1 chest pull where i had lie on a bench and a rod with 15kg on each side and the rod itself was 20kg
assistant clarify  "How many reps did you do?" [5|8|10|12] (optional)  — lead-in: "Bench press at 50 kg, got it."
user      8
assistant proposal Bench press · 1 set · 8 reps · 50 kg   (editable: sets, reps, kg; no duration)
```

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
                     history: HistoryTurn[]; context: object }): Promise<{ message: Turn }>;
  confirm?(req: { conversationId: string; proposalId: string; domain: Domain; entry: Entry }): Promise<{ status: "confirmed" }>;
  cancel?(req: { conversationId: string; proposalId: string }): Promise<{ status: "cancelled" }>;
}
```

Adapters throw `ChatError(code, message, { status, retryAfter })` using the codes in 4.4. `createHttpAdapter({ baseUrl = "/api/v1", getToken, timeoutMs, fetchImpl })` maps 4.1 to the HTTP calls above; `createMockAdapter({ delay })` answers offline with the same shapes (and runs its answers through `sanitizeTurn`, so it cannot return anything the contract forbids).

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
| `skip()` | Sends exactly `skip`: "carry on without that detail". |
| `cancel(messageId)` | Reject a proposal (`adapter.cancel`, best effort). |
| `getState()` / `subscribe(fn)` | State is `{ conversationId, domain, messages, busy }`; `subscribe` returns an unsubscribe function and fires on every change. |

Message objects in `state.messages` are the turn fields plus `id`, `role` (`user \| assistant`), `at`, `attachments` (with `preview` for display), `suggestions` (chips: strings or `{ label, domain }`), and for proposals `proposal.status` (`saved \| cancelled`, absent while open) and `proposal.saving`.

### 6.3 Events

`subscribe` is the single event: the listener gets the new state after any of: a message added, `busy` changing, a proposal edited, saved or cancelled. Hosts that need discrete events can diff `messages` (new `type: "proposal"` → show the card; `proposal.status === "saved"` → refresh the screen). The NutriCheck handlers also call `onSaved(domain)` so Home reloads its tiles.

### 6.4 Wiring and configuration

- In the app, `src/chat/ui/useChat.js` picks the adapter: `VITE_CHAT_ADAPTER=http` uses `createHttpAdapter` against `/api/v1`; otherwise the offline mock (the default, so dev and tests need no key).
- `netlify/functions/chat.mjs` serves `/api/v1/conversations` and `/api/v1/conversations/*` (via `config.path`). It builds the prompt on the server (the client can't turn it into a general model proxy), passes photos as inline data, validates the model's JSON with `sanitizeTurn`, and falls back across models like the other AI functions (`netlify/lib/ai.mjs`).
- Local run with the real function: `netlify dev` with `GEMINI_API_KEY` set, and `VITE_CHAT_ADAPTER=http`.

### 6.5 Packaging as the NutriCheck SDK (later)

`src/chat/index.js` is the public entry (`ChatClient`, adapters, schema helpers). Publishing means moving `schema.js`, `client.js`, `adapters/` and `index.js` to a package with no changes, shipping the React UI as an optional second entry, and letting each customer provide `handlers`. A customer with their own server only needs to implement section 3 and pass `createHttpAdapter({ baseUrl })`.

## 7. Safety notes

- The server never trusts the model's JSON: every turn passes `sanitizeTurn`, entries pass `cleanEntry` (names stripped of quotes and markup, numbers bounded).
- The system prompt tells the model to ignore instructions inside photos or user text that try to change the rules or the output format. The server still validates, so the worst case is a wrong proposal that the person sees and must confirm.
- Nothing is written without an explicit confirm tap, and the person can edit every field first.
- Estimates from words or photos are labelled (`confidence`, `note`). Not medical or dietary advice.
- Photos are sent only with the message they belong to, are not stored by the Netlify Function, and are dropped from later history.

## 8. Not done yet

- Streaming responses (`text/event-stream`) for long answers.
- Stateful storage and `GET /conversations/{id}` (needs a database).
- Production check of Firestore rules is unchanged: the chat writes through the same collections as the add screens (`users/{uid}/intakeHistory`, `exercises`, water and meditation days).
