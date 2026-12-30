import { AsyncLocalStorage } from "node:async_hooks";
export type Trace = {
  source: "code" | "semantic" | "cache" | "joined" | "llm";
  retries: number;
};
export const trace = new AsyncLocalStorage<Trace>();
export function source(value: Trace["source"]) {
  const current = trace.getStore();
  if (current && current.source !== "llm") current.source = value;
}
