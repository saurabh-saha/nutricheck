// NutriCheck chat SDK entry: the contract, the engine and the adapters. The React UI (ui/) and the app's handlers
// (nutricheckHandlers.js) sit on top and are not part of the SDK core.
export * from "./schema.js";
export { ChatClient, friendly, entriesOf } from "./client.js";
export { createMockAdapter, parseReps } from "./adapters/mock.js";
export { createHttpAdapter } from "./adapters/http.js";
