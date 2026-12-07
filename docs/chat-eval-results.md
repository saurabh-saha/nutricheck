# Chat flow evaluation

**Not run yet.** `npm run chat:eval` runs every scripted conversation (`tests/helpers/chatScripts.js`) 3× against Gemini and Groq through the real flow engine and overwrites this file with the pass/fail table, calls, tokens and estimated cost.

The first attempt could not produce results: `GROQ_API_KEY` is not set, and the `GEMINI_API_KEY` in `.env.local` was rejected by the API ("API key not valid"). Put valid keys in `.env.local` (or the environment) and run:

```bash
npm run chat:eval
```
