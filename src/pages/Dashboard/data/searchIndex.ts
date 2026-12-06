import type { DashData, TabId } from "../store";

export type SearchHit = {
  id: string;
  tab: TabId;
  kind: "Commande" | "Essayage" | "Message" | "Création" | "Avis";
  title: string;
  sub: string;
  meta: string;
  score: number;
};

/** Normalisation sans accents pour une recherche instantanée ultra-tolérante */
export function normalizeText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function scoreMatch(haystack: string, title: string, needle: string): number {
  if (!needle) return 0;
  if (title.startsWith(needle)) return 100;
  if (title.includes(needle)) return 80;
  if (haystack.startsWith(needle)) return 60;
  if (haystack.includes(needle)) return 40;
  return 0;
}

/**
 * Moteur de recherche instantanée en mémoire (< 1ms) synchronisé avec la BD PostgreSQL `site`.
 * Indexe commandes, essayages, messages, créations et avis avec tri par pertinence.
 */
export function searchDashboardInstant(
  data: DashData,
  rawQuery: string,
  options?: {
    kinds?: Partial<Record<"orders" | "fittings" | "messages" | "creations" | "reviews", boolean>>;
    limit?: number;
    formatEuro?: (n: number) => string;
    formatDate?: (iso: string) => string;
  }
): SearchHit[] {
  const needle = normalizeText(rawQuery);
  if (!needle) return [];

  const kinds = {
    orders: options?.kinds?.orders ?? true,
    fittings: options?.kinds?.fittings ?? true,
    messages: options?.kinds?.messages ?? true,
    creations: options?.kinds?.creations ?? true,
    reviews: options?.kinds?.reviews ?? true,
  };
  const fmtEur = options?.formatEuro ?? ((n: number) => `${n}`);
  const fmtDt = options?.formatDate ?? ((s: string) => s);
  const hits: SearchHit[] = [];

  if (kinds.orders) {
    for (const o of data.orders) {
      const title = normalizeText(`${o.ref} ${o.client}`);
      const hay = normalizeText(`${o.ref} ${o.client} ${o.email} ${o.creation} ${o.notes} ${o.step} ${o.status}`);
      const score = scoreMatch(hay, title, needle);
      if (score > 0) {
        hits.push({
          id: o.id,
          tab: "orders",
          kind: "Commande",
          title: `${o.ref} — ${o.client}`,
          sub: o.creation,
          meta: `${fmtEur(o.total)} XAF`,
          score,
        });
      }
    }
  }

  if (kinds.fittings) {
    for (const f of data.fittings) {
      const title = normalizeText(f.client);
      const hay = normalizeText(`${f.client} ${f.type} ${f.salon} ${f.stylist} ${f.date}`);
      const score = scoreMatch(hay, title, needle);
      if (score > 0) {
        hits.push({
          id: f.id,
          tab: "fittings",
          kind: "Essayage",
          title: f.client,
          sub: `${f.type} · ${f.salon}`,
          meta: `${fmtDt(f.date)} ${f.time}`,
          score,
        });
      }
    }
  }

  if (kinds.messages) {
    for (const m of data.messages) {
      const title = normalizeText(`${m.name} ${m.subject}`);
      const hay = normalizeText(`${m.name} ${m.email} ${m.subject} ${m.body}`);
      const score = scoreMatch(hay, title, needle);
      if (score > 0) {
        hits.push({
          id: m.id,
          tab: "concierge",
          kind: "Message",
          title: m.name,
          sub: m.subject,
          meta: fmtDt(m.date),
          score,
        });
      }
    }
  }

  if (kinds.creations) {
    for (const c of data.creations) {
      const title = normalizeText(c.title);
      const hay = normalizeText(`${c.title} ${c.fabric} ${c.modelRef ?? ""} ${c.category} ${c.description ?? ""}`);
      const score = scoreMatch(hay, title, needle);
      if (score > 0) {
        hits.push({
          id: c.id,
          tab: "creations",
          kind: "Création",
          title: c.title,
          sub: c.fabric || c.category,
          meta: `${fmtEur(c.price)} XAF`,
          score,
        });
      }
    }
  }

  if (kinds.reviews) {
    for (const r of data.reviews) {
      const title = normalizeText(r.client);
      const hay = normalizeText(`${r.client} ${r.model} ${r.quote}`);
      const score = scoreMatch(hay, title, needle);
      if (score > 0) {
        hits.push({
          id: r.id,
          tab: "reviews",
          kind: "Avis",
          title: r.client,
          sub: r.model,
          meta: `${r.rating}/5`,
          score,
        });
      }
    }
  }

  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, options?.limit ?? 12);
}
