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

export type Message = {
  id: string;
  name: string;
  email: string;
  subject: string;
  body: string;
  date: string;
  read: boolean;
  replied: boolean;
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

const addDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return isoDay(d);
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
/* Données initiales (miroir du seed Prisma)                           */
/* ------------------------------------------------------------------ */
export const SEED: DashData = {
  creations: [
    { id: "cr_1", title: "Robe de Mariée « Céleste »", category: "MARIEE", price: 3450, fabric: "Dentelle de Calais, organza de soie", hours: 180, image: "/couture/wedding3.webp", featured: true, available: true },
    { id: "cr_2", title: "Sérénade Étoilée", category: "GALA", price: 2190, fabric: "Tulle illusion, cristaux facettés", hours: 140, image: "/couture/party-dress4.webp", featured: true, available: true },
    { id: "cr_3", title: "Cortège Royal", category: "CORTEGE", price: 340, fabric: "Crêpe georgette, doublure satin", hours: 65, image: "/couture/other-robes5.webp", featured: false, available: true },
    { id: "cr_4", title: "Fourreau « Nocturne »", category: "GALA", price: 1890, fabric: "Faille de soie, perles de jais", hours: 120, image: "/couture/other-robes1.webp", featured: false, available: true },
    { id: "cr_5", title: "Cocktail « Rubis »", category: "COCKTAIL", price: 890, fabric: "Crêpe envers satin", hours: 48, image: "/couture/party-dress9.webp", featured: false, available: false },
    { id: "cr_6", title: "Mariée « Éternité »", category: "MARIEE", price: 4200, fabric: "Mikado de soie, dentelle Leavers", hours: 210, image: "/couture/wedding7.webp", featured: true, available: true },
  ],
  orders: [
    { id: "or_1", ref: "CMD-2026-142", client: "Inès Martin", email: "ines.m@mail.fr", creation: "Robe de Mariée « Céleste »", total: 3450, deposit: 1800, step: "BRODERIE", status: "EN_CONFECTION", dueDate: addDays(13), notes: "Traîne cathédrale 2m40" },
    { id: "or_2", ref: "CMD-2026-139", client: "Sofia Valente", email: "sofia.v@mail.fr", creation: "Mariée « Éternité »", total: 4200, deposit: 4200, step: "FINITIONS", status: "ESSAYAGE", dueDate: addDays(6), notes: "" },
    { id: "or_3", ref: "CMD-2026-133", client: "Amina Diallo", email: "amina.d@mail.fr", creation: "Cortège Royal ×6", total: 2040, deposit: 1000, step: "COUPE", status: "EN_CONFECTION", dueDate: addDays(28), notes: "6 demoiselles — même bain" },
    { id: "or_4", ref: "CMD-2026-121", client: "Clara Royer", email: "clara.r@mail.fr", creation: "Sérénade Étoilée", total: 2190, deposit: 2190, step: "FINITIONS", status: "PRETE", dueDate: addDays(2), notes: "" },
    { id: "or_5", ref: "CMD-2026-108", client: "Léa Fontaine", email: "lea.f@mail.fr", creation: "Fourreau « Nocturne »", total: 1890, deposit: 1890, step: "FINITIONS", status: "LIVREE", dueDate: addDays(-9), notes: "" },
  ],
  fittings: [
    { id: "fi_1", client: "Inès Martin", phone: "+33 6 12 45 78 90", type: "2e essayage — toile", date: addDays(0), time: "10:30", salon: "Boudoir Vendôme", stylist: "Margaux L.", status: "CONFIRME" },
    { id: "fi_2", client: "Sofia Valente", phone: "+33 6 44 21 09 87", type: "Essayage final", date: addDays(1), time: "14:30", salon: "Salon Lumière", stylist: "Éléonore V.", status: "CONFIRME" },
    { id: "fi_3", client: "Amina Diallo", phone: "+33 7 81 22 33 10", type: "Prise de mesures cortège", date: addDays(3), time: "17:00", salon: "Boudoir Vendôme", stylist: "Margaux L.", status: "EN_ATTENTE" },
    { id: "fi_4", client: "Nora Benali", phone: "+33 6 90 11 52 74", type: "Première consultation", date: addDays(5), time: "11:00", salon: "Salon Lumière", stylist: "Éléonore V.", status: "EN_ATTENTE" },
  ],
  messages: [
    { id: "ms_1", name: "Camille Durand", email: "camille.d@mail.fr", subject: "Robe de mariée — juin 2027", body: "Bonjour, je souhaiterais prendre rendez-vous pour une première consultation autour d'une robe en dentelle, mariage prévu en juin 2027.", date: addDays(0), read: false, replied: false },
    { id: "ms_2", name: "Yasmine K.", email: "yasmine.k@mail.fr", subject: "Tenue de gala sur-mesure", body: "Est-il possible de réaliser une robe de gala en 6 semaines ? Je joins mes inspirations.", date: addDays(-1), read: false, replied: false },
    { id: "ms_3", name: "Julie Morel", email: "julie.m@mail.fr", subject: "Retouches & ourlet", body: "Merci encore pour l'essayage ! Pourrait-on raccourcir l'ourlet de 2 cm ?", date: addDays(-3), read: true, replied: true },
  ],
  reviews: [
    { id: "rv_1", client: "Inès M.", model: "Mariée · Collection Céleste", rating: 5, quote: "Ma robe de mariée était encore plus belle que dans mes rêves. Le tombé de la dentelle et l'ajustement au millimètre ont ébloui tous nos invités !", avatar: "/couture/wedding2.webp", published: true },
    { id: "rv_2", client: "Sofia V.", model: "Robe Princesse Éternité", rating: 5, quote: "Un accompagnement d'exception, chaque essayage était un moment de grâce.", avatar: "/couture/wedding5.webp", published: true },
    { id: "rv_3", client: "Clara R.", model: "Gala · Sérénade Étoilée", rating: 4, quote: "Des broderies sublimes, je me suis sentie unique toute la soirée.", avatar: "/couture/party-dress2.webp", published: false },
  ],
  team: [
    { id: "tm_1", name: "Éléonore de Valois", role: "Directrice artistique", email: "eleonore@soie-couture.fr", avatar: "/couture/other-robes12.webp" },
    { id: "tm_2", name: "Margaux Lefèvre", role: "Première modéliste", email: "margaux@soie-couture.fr", avatar: "/couture/other-robes8.webp" },
    { id: "tm_3", name: "Hugo Bernard", role: "Maître brodeur", email: "hugo@soie-couture.fr", avatar: "/couture/party-dress12.webp" },
  ],
  profile: {
    name: "Éléonore de Valois",
    role: "Directrice artistique",
    email: "eleonore@soie-couture.fr",
    phone: "+33 1 42 68 55 00",
    avatar: "/couture/other-robes12.webp",
    atelier: "Maison Incandescence — Yaoundé, Cameroun",
  },
  satisfaction: [0, 1, 2, 9, 21],
  showEventsSection: false,
};

const STORAGE_KEY = "soie-couture-dashboard-v2";
export const EVENTS_VISIBILITY_EVENT = "soie-couture-events-visibility-updated";

export function getEventsSectionVisible(): boolean {
  return Boolean(loadData().showEventsSection);
}

export function loadData(): DashData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DashData>;
      return {
        ...SEED,
        ...parsed,
        showEventsSection: Boolean(parsed.showEventsSection),
      };
    }
  } catch {
    /* ignore */
  }
  return SEED;
}

export function saveData(d: DashData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(EVENTS_VISIBILITY_EVENT, { detail: Boolean(d.showEventsSection) }));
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
