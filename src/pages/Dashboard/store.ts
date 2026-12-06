/**
 * =====================================================================
 * MAISON SOIE & COUTURE — STORE DU DASHBOARD ATELIER
 * ---------------------------------------------------------------------
 * Source de vérité : PostgreSQL (Prisma) — voir prisma/schema.prisma
 * Accélérateur     : Redis (lecture seule fréquente) — src/lib/cache
 * Côté SPA, l'état est conservé localement (localStorage) et chaque
 * écriture déclenche l'invalidation ciblée des clés Redis concernées.
 * =====================================================================
 */
import { createContext, useContext } from "react";
import {
  invalidateAppointmentsCache,
  invalidateCreationsCache,
  invalidateMessagesCache,
  invalidateOrdersCache,
} from "@/lib/cache/cache-service";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */
export type TabId =
  | "overview"
  | "creations"
  | "categories"
  | "fittings"
  | "orders"
  | "concierge"
  | "clients"
  | "reviews"
  | "settings";

export type Category = string;
export type OrderStatus = "EN_CONFECTION" | "ESSAYAGE" | "PRETE" | "LIVREE";
export type Step = "ESQUISSE" | "TOILE" | "COUPE" | "BRODERIE" | "FINITIONS";
export type FittingStatus = "CONFIRME" | "EN_ATTENTE" | "ANNULE";

export type Creation = {
  id: string;
  title: string;
  category: Category;
  price: number;
  fabric: string;
  hours: number;
  image: string;
  featured: boolean;
  available: boolean;
  modelRef?: string;
  description?: string;
  fittings?: string;
  leadTime?: string;
  structureNote?: string;
  colors?: { name: string; hex: string }[];
  sizes?: string[];
};

export type Order = {
  id: string;
  ref: string;
  client: string;
  email: string;
  phone?: string;
  creation: string;
  image?: string;
  modelRef?: string;
  colorName?: string;
  size?: string;
  paymentSchedule?: string;
  paymentMethod?: string;
  total: number;
  deposit: number;
  step: Step;
  status: OrderStatus;
  dueDate: string; // yyyy-mm-dd
  delayDays?: number; // marge d'erreur atelier en jours (0..7)
  delayReason?: string;
  notes: string;
};

export type Fitting = {
  id: string;
  client: string;
  phone: string;
  type: string;
  date: string; // yyyy-mm-dd
  time: string; // HH:mm
  salon: string;
  stylist: string;
  status: FittingStatus;
};

export type MessageReply = {
  id: string;
  sender: "atelier" | "client";
  senderName: string;
  text: string;
  sentAt: string; // ISO timestamp
  messageId?: string;
};

export type Message = {
  id: string;
  name: string;
  email: string;
  subject: string;
  body: string;
  date: string;
  read: boolean;
  replied: boolean;
  thread?: MessageReply[];
};

export type Review = {
  id: string;
  client: string;
  model: string;
  rating: number;
  quote: string;
  avatar: string;
  published: boolean;
};

export type Member = {
  id: string;
  name: string;
  role: string;
  email: string;
  avatar: string;
};

export type Profile = {
  name: string;
  role: string;
  email: string;
  phone: string;
  avatar: string;
  atelier: string;
};

export type DashData = {
  creations: Creation[];
  orders: Order[];
  fittings: Fitting[];
  messages: Message[];
  reviews: Review[];
  team: Member[];
  profile: Profile;
  satisfaction: number[]; // votes 0..4
  showEventsSection: boolean;
  showSilhouetteSection: boolean;
};

/* ------------------------------------------------------------------ */
/* Libellés                                                            */
/* ------------------------------------------------------------------ */
export const CATEGORY_LABEL: Record<string, string> = {
  MARIEE: "Mariée",
  GALA: "Gala",
  COCKTAIL: "Cocktail",
  CORTEGE: "Cortège",
  wedding: "Mariage & Nuptial",
  party: "Gala & Prestige",
  bespoke: "Souveraineté & Tradition",
  cocktail: "Cortège & Cérémonie",
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  EN_CONFECTION: "En confection",
  ESSAYAGE: "Essayage requis",
  PRETE: "Prête",
  LIVREE: "Livrée",
};

export const STEP_LABEL: Record<Step, string> = {
  ESQUISSE: "Esquisse",
  TOILE: "Toile",
  COUPE: "Coupe & Moulage",
  BRODERIE: "Broderie main",
  FINITIONS: "Finitions",
};

export const STEPS: Step[] = ["ESQUISSE", "TOILE", "COUPE", "BRODERIE", "FINITIONS"];

export const FITTING_STATUS_LABEL: Record<FittingStatus, string> = {
  CONFIRME: "Confirmé",
  EN_ATTENTE: "En attente",
  ANNULE: "Annulé",
};

/* ------------------------------------------------------------------ */
/* Utilitaires                                                         */
/* ------------------------------------------------------------------ */
export const uid = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const euro = (n: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n);

export const isoDay = (d: Date) => {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};

export const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("fr-FR", opts);
};

export const daysUntil = (iso: string) => {
  const target = new Date(`${iso}T12:00:00`).getTime();
  const now = new Date();
  now.setHours(12, 0, 0, 0);
  return Math.round((target - now.getTime()) / 86400000);
};

/* ------------------------------------------------------------------ */
/* État initial vierge — ZERO donnée fictive (source : PostgreSQL site) */
/* ------------------------------------------------------------------ */
export const EMPTY_DATA: DashData = {
  creations: [],
  orders: [],
  fittings: [],
  messages: [],
  reviews: [],
  team: [],
  profile: {
    name: "",
    role: "",
    email: "",
    phone: "",
    avatar: "",
    atelier: "Maison Incandescence",
  },
  satisfaction: [0, 0, 0, 0, 0],
  showEventsSection: false,
  showSilhouetteSection: false,
};

/** Alias conservé pour compatibilité des imports — strictement vierge */
export const SEED: DashData = EMPTY_DATA;

const LEGACY_MOCK_KEY = "soie-couture-dashboard-v2";
const STORAGE_KEY = "site-dashboard-live-v3";
export const EVENTS_VISIBILITY_EVENT = "soie-couture-events-visibility-updated";
export const SILHOUETTE_VISIBILITY_EVENT = "soie-couture-silhouette-visibility-updated";

export function getEventsSectionVisible(): boolean {
  return Boolean(loadData().showEventsSection);
}

export function getSilhouetteSectionVisible(): boolean {
  return Boolean(loadData().showSilhouetteSection);
}

export function loadData(): DashData {
  try {
    // Purge définitive des anciennes données fictives en cache navigateur
    if (localStorage.getItem(LEGACY_MOCK_KEY)) {
      localStorage.removeItem(LEGACY_MOCK_KEY);
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DashData>;
      return {
        ...EMPTY_DATA,
        ...parsed,
        profile: { ...EMPTY_DATA.profile, ...(parsed.profile ?? {}) },
        showEventsSection: Boolean(parsed.showEventsSection),
        showSilhouetteSection: Boolean(parsed.showSilhouetteSection),
      };
    }
  } catch {
    /* ignore */
  }
  return EMPTY_DATA;
}

export function saveData(d: DashData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(EVENTS_VISIBILITY_EVENT, { detail: Boolean(d.showEventsSection) }));
      window.dispatchEvent(new CustomEvent(SILHOUETTE_VISIBILITY_EVENT, { detail: Boolean(d.showSilhouetteSection) }));
    }
  } catch {
    /* ignore */
  }
}

/** Invalidation Redis ciblée selon la collection modifiée */
export function invalidateFor(key: keyof DashData) {
  const map: Partial<Record<keyof DashData, () => Promise<void>>> = {
    creations: invalidateCreationsCache,
    orders: invalidateOrdersCache,
    fittings: invalidateAppointmentsCache,
    messages: invalidateMessagesCache,
  };
  map[key]?.().catch(() => undefined);
}

/* ------------------------------------------------------------------ */
/* Contexte                                                            */
/* ------------------------------------------------------------------ */
export type Toast = { id: number; text: string; tone?: "ok" | "warn" };

export type DashCtx = {
  data: DashData;
  update: <K extends keyof DashData>(key: K, fn: (prev: DashData[K]) => DashData[K]) => void;
  goTo: (tab: TabId, intent?: string) => void;
  intent: string | null;
  clearIntent: () => void;
  notify: (text: string, tone?: "ok" | "warn") => void;
  privateMode: boolean;
  setPrivateMode: (v: boolean) => void;
  theme: "light" | "dark";
  setTheme: (t: "light" | "dark") => void;
  resetData: () => void;
};

export const DashContext = createContext<DashCtx | null>(null);

export function useDash() {
  const ctx = useContext(DashContext);
  if (!ctx) throw new Error("useDash doit être utilisé dans <DashboardPage />");
  return ctx;
}
