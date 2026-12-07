import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { ChatClient, createMockAdapter, createHttpAdapter } from "../index.js";
import { useChatHandlers } from "../nutricheckHandlers.js";
import { auth } from "../../utils/firebaseConfig";

// VITE_CHAT_ADAPTER=http talks to netlify/functions/chat.mjs; anything else (the default) is the offline mock.
const makeAdapter = () => (import.meta.env.VITE_CHAT_ADAPTER === "http"
  ? createHttpAdapter({ getToken: async () => auth.currentUser?.getIdToken() ?? null })
  : createMockAdapter());

/** One ChatClient for the life of the component: { state, chat }. */
export function useChat({ onSaved } = {}) {
  const handlers = useChatHandlers({ onSaved });
  const chat = useMemo(() => new ChatClient({ adapter: makeAdapter(), fallbackAdapter: createMockAdapter(), handlers }), [handlers]);
  const started = useRef(false);
  useEffect(() => { if (!started.current) { started.current = true; chat.start(); } }, [chat]);
  const state = useSyncExternalStore((fn) => chat.subscribe(fn), () => chat.getState());
  return { state, chat };
}
