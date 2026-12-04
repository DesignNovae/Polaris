import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Which models actually answered during one API request.
 *
 * With a backup model behind Gemma, the model a response reports can no longer
 * be assumed. Every route runs inside `withErrorHandling`, which opens one of
 * these per request; the Gemma client records each model that produced text,
 * and routes report `answeredModelId()` instead of the configured default.
 */
const store = new AsyncLocalStorage<Set<string>>();

export function runWithModelTrace<T>(fn: () => T): T {
  return store.run(new Set<string>(), fn);
}

export function recordAnsweringModel(model: string): void {
  store.getStore()?.add(model);
}

/** The model(s) that answered in this request, or `fallback` if none did yet. */
export function answeredModelId(fallback: string): string {
  const models = store.getStore();
  return models && models.size ? [...models].join(" + ") : fallback;
}
