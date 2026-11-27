"use client";

import { createContext, useContext } from "react";
import type { Conference } from "@/lib/conference-types";
import type { AuthUser } from "@/components/site/auth-context";

export type { Conference };

export type PublicationStatus = "published" | "review" | "working";

export type Publication = {
  id: string;
  title: string;
  authors: string;
  venue: string | null;
  year: number | null;
  status: PublicationStatus | string;
  url: string | null;
  abstract: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AgendaEvent = {
  id: string;
  title: string;
  description: string | null;
  date: string;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  link: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ContactMessage = {
  id: string;
  lastName: string;
  firstName: string;
  email: string;
  phone: string | null;
  message: string;
  read: boolean;
  createdAt: string;
  updatedAt: string;
};

export type DashUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  avatar: string | null;
  createdAt: string;
};

export type TabId =
  | "overview"
  | "conferences"
  | "publications"
  | "agenda"
  | "messages"
  | "analytics"
  | "users"
  | "settings"
  | "help";

/** Optional intent passed when navigating (e.g. open the "create" drawer). */
export type Intent = { action: "create"; date?: string } | { action: "edit"; id: string } | null;

export type DataKind = "conferences" | "publications" | "events" | "users" | "messages";

export type DashboardCtx = {
  me: AuthUser;
  setMe: (u: AuthUser) => void;
  conferences: Conference[];
  publications: Publication[];
  events: AgendaEvent[];
  messages: ContactMessage[];
  users: DashUser[];
  refresh: (kind: DataKind) => Promise<void>;
  api: <T = Record<string, unknown>>(url: string, method?: string, body?: unknown) => Promise<T>;
  upload: (file: File) => Promise<string>;
  goTo: (tab: TabId, intent?: Intent) => void;
  goBack: () => void;
  canGoBack: boolean;
  intent: Intent;
  clearIntent: () => void;
};

export const DashboardContext = createContext<DashboardCtx | null>(null);

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error("useDashboard must be used inside <DashboardContext.Provider>");
  return ctx;
}

/* ------------------------------------------------------------------ */
/* Date helpers                                                        */
/* ------------------------------------------------------------------ */

/** Parse "YYYY-MM-DD" as a local date, otherwise fall back to Date parsing. */
export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

export function toISODate(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function fmtDate(value: string | null | undefined, opts?: Intl.DateTimeFormatOptions) {
  const d = parseDate(value);
  if (!d) return value || "";
  return d.toLocaleString("en-US", opts ?? { day: "numeric", month: "short", year: "numeric" });
}

export function isThisMonth(value: string) {
  const d = new Date(value);
  const now = new Date();
  return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
}

export const STATUS_META: Record<string, { label: string; pill: "pillSuccess" | "pillWarn" | "pillInfo" }> = {
  published: { label: "Published", pill: "pillSuccess" },
  review: { label: "In review", pill: "pillWarn" },
  working: { label: "Working paper", pill: "pillInfo" },
};

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

