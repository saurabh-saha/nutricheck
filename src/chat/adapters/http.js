// The adapter that talks to a server implementing docs/chat-api.md (in this repo: netlify/functions/chat.mjs).
// `getToken` is optional: a Firebase ID token gets the signed-in limits, no token gets the guest limits.
import { ChatError, sanitizeTurn, API_VERSION } from "../schema.js";

export function createHttpAdapter({ baseUrl = `/api/${API_VERSION}`, getToken = async () => null, timeoutMs = 25000, fetchImpl = (...a) => fetch(...a) } = {}) {
  async function call(method, path, body) {
    const token = await getToken().catch(() => null);
    let res;
    try {
      res = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw new ChatError("unavailable", err?.message, {});
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = data?.error || {};
      throw new ChatError(e.code || (res.status === 429 ? "rate_limited" : res.status === 401 ? "unauthorized" : res.status === 413 ? "payload_too_large" : res.status >= 500 ? "unavailable" : "invalid_request"), e.message,
        { status: res.status, retryAfter: Number(res.headers?.get?.("Retry-After")) || e.retryAfter, resetsAt: e.resetsAt, remainingPct: e.remainingPct });
    }
    return data;
  }
  return {
    name: "http",
    createConversation: () => call("POST", "/conversations", {}),
    async sendMessage({ conversationId, domain, content, history, flow, context }) {
      const data = await call("POST", `/conversations/${encodeURIComponent(conversationId)}/messages`, { domain, content, history, ...(flow ? { flow } : {}), context });
      const message = sanitizeTurn(data?.message, { domain });
      if (!message) throw new ChatError("unavailable", "The assistant sent something I couldn't read.");
      return { message, ...(data?.budget ? { budget: data.budget } : {}) };
    },
    confirm: ({ conversationId, proposalId, domain, entry, entries }) => call("POST", `/conversations/${encodeURIComponent(conversationId)}/proposals/${encodeURIComponent(proposalId)}/confirm`, { domain, entry, entries: entries || [entry] }),
    cancel: ({ conversationId, proposalId }) => call("POST", `/conversations/${encodeURIComponent(conversationId)}/proposals/${encodeURIComponent(proposalId)}/cancel`, {}),
  };
}
