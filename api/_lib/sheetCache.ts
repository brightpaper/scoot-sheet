/**
 * Short in-memory cache for sheet reads that every Team Dashboard / Enquiries view repeats
 * (Surat Indent, Factory, NBD). Lives as long as the warm serverless instance; one read at a
 * time per key (callers arriving meanwhile share it). A write drops the key.
 */
const store = new Map<string, { at: number; value: Promise<unknown> }>();
export const SHEET_TTL = 60_000;

export function cached<T>(key: string, load: () => Promise<T>, fresh = false, ttl = SHEET_TTL): Promise<T> {
  const hit = store.get(key);
  if (!fresh && hit && Date.now() - hit.at < ttl) return hit.value as Promise<T>;
  const value = load();
  store.set(key, { at: Date.now(), value });
  value.catch(() => { if (store.get(key)?.value === value) store.delete(key); }); // never keep a failure
  return value;
}

export const dropCached = (key: string) => { store.delete(key); };
