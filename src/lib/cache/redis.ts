/**
 * =====================================================================
 * MAISON SOIE & COUTURE — REDIS CACHE ENGINE
 * Architecture: Accélérateur de Performance (Vitesse Pure)
 * =====================================================================
 * Place Redis en couche de cache pour soulager PostgreSQL sur les données
 * fréquemment lues :
 * - Profils utilisateurs & permissions (couture:user:*)
 * - Catalogue des créations & collections (couture:creations:*)
 * - Planning des séances d'essayage (couture:appointments:*)
 * - Télémétrie & KPIs de l'atelier (couture:stats:kpis)
 */

type CacheEntry<T = unknown> = {
  data: T;
  expiresAt: number;
};

// In-Memory & LocalStorage High-Speed Fallback Store
const memoryStore = new Map<string, CacheEntry>();

export interface CacheClient {
  get<T = unknown>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  delPattern(pattern: string): Promise<number>;
  flush(): Promise<void>;
  isRedisConnected(): boolean;
}

class ResilientRedisCache implements CacheClient {
  private redisInstance: any = null;
  private connected: boolean = false;
  private initialized: boolean = false;

  constructor() {
    this.initRedis();
  }

  private async initRedis() {
    // Only attempt native ioredis in Node.js runtime (not in pure browser)
    if (typeof window === "undefined") {
      try {
        const redisPkg = "ioredis";
        const Redis = (await import(/* @vite-ignore */ redisPkg)).default;
        const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
        this.redisInstance = new Redis(redisUrl, {
          lazyConnect: true,
          maxRetriesPerRequest: 1,
          connectTimeout: 2000,
          retryStrategy: () => null, // don't hang if local redis is not running
        });

        await this.redisInstance.connect();
        this.connected = true;
        console.log("⚡ [Redis Cache] Connected to Redis instance at", redisUrl);
      } catch (e) {
        this.connected = false;
        console.warn("ℹ️ [Redis Cache] Standalone Redis not detected. Operating in High-Speed Memory Cache fallback mode.");
      }
    }
    this.initialized = true;
  }

  public isRedisConnected(): boolean {
    return this.connected;
  }

  public async get<T = unknown>(key: string): Promise<T | null> {
    const start = performance.now();

    // 1. Check native Redis if online
    if (this.connected && this.redisInstance) {
      try {
        const raw = await this.redisInstance.get(key);
        if (raw) {
          const duration = (performance.now() - start).toFixed(2);
          console.log(`🚀 [Redis Cache HIT] Key: "${key}" (${duration}ms)`);
          return JSON.parse(raw) as T;
        }
      } catch (e) {
        // Fallback to memory
      }
    }

    // 2. High-speed Memory Store
    const entry = memoryStore.get(key);
    if (entry) {
      if (Date.now() > entry.expiresAt) {
        memoryStore.delete(key);
      } else {
        const duration = (performance.now() - start).toFixed(2);
        console.log(`⚡ [Memory Cache HIT] Key: "${key}" (${duration}ms)`);
        return entry.data as T;
      }
    }

    // 3. Browser localStorage secondary cache if available
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem(`cache:${key}`);
        if (stored) {
          const parsed = JSON.parse(stored) as CacheEntry<T>;
          if (Date.now() < parsed.expiresAt) {
            memoryStore.set(key, parsed);
            return parsed.data;
          }
          localStorage.removeItem(`cache:${key}`);
        }
      } catch {}
    }

    const duration = (performance.now() - start).toFixed(2);
    console.log(`🔎 [Cache MISS] Key: "${key}" (${duration}ms)`);
    return null;
  }

  public async set(key: string, value: unknown, ttlSeconds: number = 3600): Promise<void> {
    const expiresAt = Date.now() + ttlSeconds * 1000;
    const entry: CacheEntry = { data: value, expiresAt };

    // Set memory
    memoryStore.set(key, entry);

    // Set localStorage if browser
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(`cache:${key}`, JSON.stringify(entry));
      } catch {}
    }

    // Set Redis if connected
    if (this.connected && this.redisInstance) {
      try {
        await this.redisInstance.set(key, JSON.stringify(value), "EX", ttlSeconds);
      } catch {}
    }
  }

  public async del(key: string): Promise<void> {
    memoryStore.delete(key);
    if (typeof window !== "undefined") {
      localStorage.removeItem(`cache:${key}`);
    }
    if (this.connected && this.redisInstance) {
      try {
        await this.redisInstance.del(key);
      } catch {}
    }
  }

  public async delPattern(pattern: string): Promise<number> {
    let deletedCount = 0;
    const regex = new RegExp("^" + pattern.replace(/\*/g, ".*") + "$");

    // Clear memory
    for (const key of memoryStore.keys()) {
      if (regex.test(key)) {
        memoryStore.delete(key);
        deletedCount++;
      }
    }

    // Clear localStorage
    if (typeof window !== "undefined") {
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const rawKey = localStorage.key(i);
          if (rawKey && rawKey.startsWith("cache:")) {
            const key = rawKey.replace("cache:", "");
            if (regex.test(key)) {
              localStorage.removeItem(rawKey);
            }
          }
        }
      } catch {}
    }

    // Clear Redis
    if (this.connected && this.redisInstance) {
      try {
        const keys = await this.redisInstance.keys(pattern);
        if (keys.length > 0) {
          await this.redisInstance.del(...keys);
          deletedCount += keys.length;
        }
      } catch {}
    }

    console.log(`🧹 [Cache Invalidation] Pattern: "${pattern}" (${deletedCount} keys purged)`);
    return deletedCount;
  }

  public async flush(): Promise<void> {
    memoryStore.clear();
    if (typeof window !== "undefined") {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith("cache:")) localStorage.removeItem(k);
      }
    }
    if (this.connected && this.redisInstance) {
      try {
        await this.redisInstance.flushdb();
      } catch {}
    }
  }
}

export const cache = new ResilientRedisCache();
