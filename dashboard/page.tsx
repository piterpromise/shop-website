import { db } from "@/lib/db";
import { ModernDashboardClient } from "@/components/dashboard/dashboard-client";
import type { Conference as ConferenceType } from "@/lib/conference-types";
import type { AgendaEvent, ContactMessage, Publication } from "@/components/dashboard/dashboard-context";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [rawConferences, rawPublications, rawEvents, rawMessages] = await Promise.all([
    db.conference?.findMany
      ? db.conference.findMany({
          orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
        })
      : [],
    db.publication?.findMany
      ? db.publication.findMany({
          orderBy: [{ year: "desc" }, { createdAt: "desc" }],
        })
      : [],
    db.event?.findMany
      ? db.event.findMany({
          orderBy: [{ date: "asc" }, { startTime: "asc" }],
        })
      : [],
    db.contactMessage?.findMany
      ? db.contactMessage.findMany({
          orderBy: { createdAt: "desc" },
        })
      : [],
  ]);

  const conferences: ConferenceType[] = rawConferences.map((c) => ({
    id: c.id,
    title: c.title,
    theme: c.theme,
    description: c.description,
    location: c.location,
    date: c.date,
    imageUrl: c.imageUrl,
    gallery: c.gallery,
    featured: c.featured,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  }));

  const publications: Publication[] = rawPublications.map((p) => ({
    id: p.id,
    title: p.title,
    authors: p.authors,
    venue: p.venue,
    year: p.year,
    status: p.status,
    url: p.url,
    abstract: p.abstract,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }));

  const events: AgendaEvent[] = rawEvents.map((e) => ({
    id: e.id,
    title: e.title,
    description: e.description,
    date: e.date,
    startTime: e.startTime,
    endTime: e.endTime,
    location: e.location,
    link: e.link,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  }));

  const messages: ContactMessage[] = rawMessages.map((m) => ({
    id: m.id,
    lastName: m.lastName,
    firstName: m.firstName,
    email: m.email,
    phone: m.phone,
    message: m.message,
    read: m.read,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  }));

  return (
    <ModernDashboardClient
      initialConferences={conferences}
      initialPublications={publications}
      initialEvents={events}
      initialMessages={messages}
    />
  );
}
