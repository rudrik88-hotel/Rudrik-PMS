// ============================================================
// CENTRALIZED PROPERTY-SCOPED SWR DATA CACHE & DEDUPER
// Ensures navigating between PMS pages renders cached data
// instantaneously while silently refreshing stale entries.
// ============================================================

export interface CacheEntry<T = unknown> {
  data: T;
  timestamp: number;
}

const DEFAULT_STALE_TIME_MS = 45_000;

const cacheStore = new Map<string, CacheEntry<unknown>>();
const inFlightStore = new Map<string, Promise<unknown>>();
const warmedProperties = new Set<string>();

export function buildCacheKey(
  namespace: string,
  propertyId: string,
  subKey: string = "default"
): string {
  return `${namespace}::${propertyId}::${subKey}`;
}

export function getCachedData<T>(
  namespace: string,
  propertyId: string | undefined | null,
  subKey: string = "default",
  maxAgeMs?: number
): T | undefined {
  if (!propertyId) return undefined;
  const entry = cacheStore.get(buildCacheKey(namespace, propertyId, subKey));
  if (!entry) return undefined;
  if (maxAgeMs !== undefined && Date.now() - entry.timestamp > maxAgeMs) {
    return undefined;
  }
  return entry.data as T;
}

export function isCacheFresh(
  namespace: string,
  propertyId: string | undefined | null,
  subKey: string = "default",
  staleTimeMs: number = DEFAULT_STALE_TIME_MS
): boolean {
  if (!propertyId) return false;
  const entry = cacheStore.get(buildCacheKey(namespace, propertyId, subKey));
  if (!entry) return false;
  return Date.now() - entry.timestamp < staleTimeMs;
}

export function setCachedData<T>(
  namespace: string,
  propertyId: string | undefined | null,
  data: T,
  subKey: string = "default"
): T {
  if (!propertyId) return data;
  cacheStore.set(buildCacheKey(namespace, propertyId, subKey), {
    data,
    timestamp: Date.now(),
  });
  return data;
}

export function invalidateCache(
  propertyId?: string | null,
  namespace?: string
): void {
  if (!propertyId && !namespace) {
    cacheStore.clear();
    inFlightStore.clear();
    warmedProperties.clear();
    return;
  }

  for (const key of Array.from(cacheStore.keys())) {
    const [entryNs, entryProp] = key.split("::");
    const matchProp = !propertyId || entryProp === propertyId;
    const matchNs = !namespace || entryNs === namespace;
    if (matchProp && matchNs) {
      cacheStore.delete(key);
    }
  }

  if (propertyId && !namespace) {
    warmedProperties.delete(propertyId);
  }
}

export function markPropertyWarmed(propertyId: string): boolean {
  if (warmedProperties.has(propertyId)) return false;
  warmedProperties.add(propertyId);
  return true;
}

/**
 * Coalesces concurrent identical requests into a single network promise.
 */
export function dedupeInFlight<T>(
  key: string,
  fetcher: () => Promise<T>
): Promise<T> {
  const existing = inFlightStore.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }

  const promise = fetcher().finally(() => {
    inFlightStore.delete(key);
  });

  inFlightStore.set(key, promise);
  return promise;
}
