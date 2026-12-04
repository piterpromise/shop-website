import type { DashData } from "../store";

const API_BASE = "/api/site";

export type DbSyncState = "connected" | "syncing" | "offline";

/** Charge l'intégralité des données réelles depuis PostgreSQL (`site`) */
export async function fetchDashboardFromDb(): Promise<DashData | null> {
  try {
    const res = await fetch(`${API_BASE}/dashboard`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { ok?: boolean; data?: DashData };
    return json.ok && json.data ? json.data : null;
  } catch {
    return null;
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
