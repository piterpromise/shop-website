/**
 * =====================================================================
 * MAISON SOIE & COUTURE — CACHE SERVICE & REPOSITORY ADAPTER
 * Pattern: Read-Through Cache + Targeted Write-Invalidation
 * =====================================================================
 */

import { cache } from "./redis";

export const CACHE_KEYS = {
  USER_PROFILE: (id: string) => `couture:user:${id}`,
  CREATIONS_ALL: "couture:creations:all",
  CREATIONS_CATEGORY: (cat: string) => `couture:creations:cat:${cat}`,
  APPOINTMENTS_DATE: (date: string) => `couture:appointments:date:${date}`,
  APPOINTMENTS_ALL: "couture:appointments:all",
  ORDERS_ALL: "couture:orders:all",
  MESSAGES_ALL: "couture:messages:all",
  TESTIMONIALS_ALL: "couture:testimonials:all",
  STATS_KPIS: "couture:stats:kpis",
};

export const TTL = {
  USER: 1800,         // 30 mins
  CREATIONS: 7200,    // 2 hours (rarely changes)
  APPOINTMENTS: 300,  // 5 mins
  ORDERS: 600,        // 10 mins
  MESSAGES: 120,      // 2 mins
  TESTIMONIALS: 3600, // 1 hour
  KPIS: 600,          // 10 mins
};

/**
 * Read-Through Cache Helper
 * Checks Redis first; if absent (Cache MISS), calls PostgreSQL fetcher,
 * saves to Redis with TTL, then returns data.
 */
export async function getOrSetCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 3600
): Promise<{ data: T; source: "REDIS_CACHE" | "POSTGRESQL_DB"; latencyMs: number }> {
  const start = performance.now();

  const cachedData = await cache.get<T>(key);
  if (cachedData !== null) {
    const latency = Number((performance.now() - start).toFixed(2));
    return { data: cachedData, source: "REDIS_CACHE", latencyMs: latency };
  }

  // Fallback to primary PostgreSQL database
  const freshData = await fetcher();
  await cache.set(key, freshData, ttlSeconds);
  const latency = Number((performance.now() - start).toFixed(2));

  return { data: freshData, source: "POSTGRESQL_DB", latencyMs: latency };
}

/**
 * Cache Invalidation Hooks on Mutation (Write/Update/Delete)
 */
export async function invalidateCreationsCache() {
  await cache.delPattern("couture:creations:*");
  await cache.del(CACHE_KEYS.STATS_KPIS);
}

export async function invalidateAppointmentsCache() {
  await cache.delPattern("couture:appointments:*");
  await cache.del(CACHE_KEYS.STATS_KPIS);
}

export async function invalidateOrdersCache() {
  await cache.delPattern("couture:orders:*");
  await cache.del(CACHE_KEYS.STATS_KPIS);
}

export async function invalidateMessagesCache() {
  await cache.delPattern("couture:messages:*");
  await cache.del(CACHE_KEYS.STATS_KPIS);
}

export async function invalidateUserCache(userId: string) {
  await cache.del(CACHE_KEYS.USER_PROFILE(userId));
}
