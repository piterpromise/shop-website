import type { DashData, Message, Order } from "../store";

const API_BASE = "/api/site";

export type DbSyncState = "connected" | "syncing" | "offline";

/** Charge l'intégralité des données réelles depuis PostgreSQL (`site`) */
export async function fetchDashboardFromDb(): Promise<DashData | null> {
  try {
    const res = await fetch(`${API_BASE}/dashboard`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { ok?: boolean; data?: DashData };
    return json.ok && json.data ? json.data : null;
  } catch {
    return null;
  }
}

/** Insère atomiquement une ou plusieurs commandes (+ message Conciergerie) dans PostgreSQL (`site`) */
export async function createOrderInDb(
  orders: Order | Order[],
  message?: Message
): Promise<boolean> {
  try {
    const payload = {
      orders: Array.isArray(orders) ? orders : [orders],
      ...(message ? { message } : {}),
    };
    const res = await fetch(`${API_BASE}/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Persiste immédiatement une collection modifiée dans PostgreSQL (`site`) */
export async function syncCollectionToDb<K extends keyof DashData>(
  key: K,
  value: DashData[K]
): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/dashboard/${String(key)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Vide toutes les tables de la BD `site` (zéro donnée fictive) */
export async function resetDatabaseTables(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/reset`, { method: "POST" });
    return res.ok;
  } catch {
    return false;
  }
}
