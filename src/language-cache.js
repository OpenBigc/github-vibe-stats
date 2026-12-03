import { CardError } from "./errors.js";

export function createLanguageCache(fetchLanguages, {
  now = Date.now,
  freshFor = 60 * 60 * 1000,
  serveFor = 24 * 60 * 60 * 1000,
  capacity = 256,
  concurrency = 8,
} = {}) {
  const cached = new Map();
  const pending = new Map();
  let rateLimitedUntil = 0;

  function remember(key, entry) {
    cached.delete(key);
    cached.set(key, entry);
    if (cached.size > capacity) cached.delete(cached.keys().next().value);
  }

  return async function getLanguages(username) {
    const key = username.toLowerCase();
    const entry = cached.get(key);
    const age = entry ? now() - entry.time : Infinity;
    const stale = age < serveFor ? { data: entry.data, stale: true } : undefined;
    if (age < freshFor) {
      remember(key, entry);
      return { data: entry.data, stale: false };
    }
    if (entry && !stale) cached.delete(key);
    if (pending.has(key)) return pending.get(key);
    if (rateLimitedUntil > now()) {
      if (stale) return stale;
      throw new CardError(429, "GitHub rate limit reached", Math.ceil((rateLimitedUntil - now()) / 1000));
    }
    if (pending.size >= concurrency) {
      if (stale) return stale;
      throw new CardError(503, "GitHub language data temporarily unavailable", 5);
    }

    const request = Promise.resolve()
      .then(() => fetchLanguages(username))
      .then((data) => {
        remember(key, { data, time: now() });
        return { data, stale: false };
      })
      .catch((error) => {
        if (error.status === 429) {
          rateLimitedUntil = Math.max(rateLimitedUntil, now() + (error.retryAfter ?? 60) * 1000);
        }
        if (stale && (error.status === 429 || error.status >= 500)) return stale;
        if (error.status === 404) cached.delete(key);
        throw error;
      })
      .finally(() => pending.delete(key));

    pending.set(key, request);
    return request;
  };
}
