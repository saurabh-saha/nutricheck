// NutriCheck chat SDK entry: the contract, the engine and the adapters. The React UI (ui/) and the app's handlers
// (nutricheckHandlers.js) sit on top and are not part of the SDK core.
export * from "./schema.js";
export { ChatClient, friendly, entriesOf } from "./client.js";
export { createMockAdapter } from "./adapters/mock.js";
export { createFlowAdapter, handleMessage, detectDomain } from "./adapters/flow.js";
export * from "./flows/index.js";
export { createHttpAdapter } from "./adapters/http.js";
