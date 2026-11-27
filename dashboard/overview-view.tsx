"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  Clock,
  Download,
  GraduationCap,
  Landmark,
  LineChart,
  MapPin,
  Pause,
  Play,
  Plus,
  ScrollText,
  Square,
  TrendingUp,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import s from "./dashboard.module.css";
import { Gauge, PillBars } from "./charts";
import { Avatar, PageHead, cx } from "./ui";
import {
  STATUS_META,
  fmtDate,
  isThisMonth,
  parseDate,
  startOfDay,
  useDashboard,
  type AgendaEvent,
  type Conference,
  type Publication,
} from "./dashboard-context";

/* ------------------------------------------------------------------ */
/* Shared stats helpers                                                */
/* ------------------------------------------------------------------ */
export function monthlyActivity(
  months: number,
  conferences: Conference[],
  publications: Publication[],
  events: AgendaEvent[]
) {
  const now = new Date();
  const buckets = Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    return {
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: d.toLocaleDateString("en-US", { month: "short" }).replace(".", ""),
      value: 0,
    };
  });
  const bump = (d: Date | null) => {
    if (!d) return;
    const b = buckets.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (b) b.value += 1;
  };
  conferences.forEach((c) => bump(parseDate(c.date) ?? new Date(c.createdAt)));
  publications.forEach((p) => bump(new Date(p.createdAt)));
  events.forEach((e) => bump(parseDate(e.date)));
  return buckets;
}

export function isAppointmentEnded(
  date?: Date | null,
  dateStr?: string | null,
  endTime?: string | null,
  startTime?: string | null
): boolean {
  const parsed = date ?? (dateStr ? parseDate(dateStr) : null);
  if (!parsed) return false;

  const now = new Date();
  const eventEnd = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 23, 59, 59, 999);

  if (endTime || startTime) {
    const timeStr = endTime || startTime;
    const [h, m] = (timeStr || "").split(":").map(Number);
    if (!isNaN(h)) {
      eventEnd.setHours(h, isNaN(m) ? 0 : m, 0, 0);
      if (!endTime && startTime) {
        eventEnd.setHours(eventEnd.getHours() + 1);
      }
    }
  }

  return now.getTime() > eventEnd.getTime();
}

export function upcomingItems(events: AgendaEvent[], conferences: Conference[]) {
  const items = [
    ...events.map((e) => {
      const d = parseDate(e.date);
      const isEnded = isAppointmentEnded(d, e.date, e.endTime, e.startTime);
      return { kind: "event" as const, date: d, event: e, conference: null, isEnded };
    }),
    ...conferences.map((c) => {
      const d = parseDate(c.date);
      const isEnded = isAppointmentEnded(d, c.date, null, null);
      return { kind: "conference" as const, date: d, event: null, conference: c, isEnded };
    }),
  ].filter((x) => x.date !== null);

  // Chronological sort
  items.sort((a, b) => a.date!.getTime() - b.date!.getTime());

  // Prioritize upcoming events that have NOT ended yet
  const nonEnded = items.filter((x) => !x.isEnded);
  if (nonEnded.length > 0) {
    return nonEnded;
  }

  // If all events are ended, return the ended events with the most recent first
  return items.filter((x) => x.isEnded).reverse();
}

const PUB_ICONS = [
  { icon: ScrollText, bg: "var(--db-primary-tint)", fg: "var(--db-primary)" },
  { icon: LineChart, bg: "var(--db-success-tint)", fg: "var(--db-success)" },
  { icon: Landmark, bg: "var(--db-warn-tint)", fg: "var(--db-warn)" },
  { icon: BookOpen, bg: "var(--db-danger-tint)", fg: "var(--db-danger)" },
  { icon: GraduationCap, bg: "var(--db-primary-tint-2)", fg: "var(--db-primary-deep)" },
];

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */
export function OverviewView() {
  const { conferences, publications, events, users, goTo } = useDashboard();

  const upcoming = useMemo(() => upcomingItems(events, conferences), [events, conferences]);
  const activity = useMemo(
    () => monthlyActivity(7, conferences, publications, events),
    [conferences, publications, events]
  );
  const weekAhead = upcoming.filter((u) => u.date!.getTime() - Date.now() < 7 * 864e5).length;
  const published = publications.filter((p) => p.status === "published").length;
  const review = publications.filter((p) => p.status === "review").length;
  const working = publications.length - published - review;
  const pct = publications.length ? Math.round((published / publications.length) * 100) : 0;
  const admins = users.filter((u) => u.role === "admin").length;

  const exportData = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), conferences, publications, events }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jb-tondji-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Data export downloaded");
  };

  // Recency timestamps for each domain (FIFO line-by-line)
  const confTime = useMemo(
    () =>
      Math.max(
        0,
        ...conferences.map((c) => {
          const t = c.updatedAt || c.createdAt || c.date;
          return t ? new Date(t).getTime() : 0;
        })
      ),
    [conferences]
  );

  const pubTime = useMemo(
    () =>
      Math.max(
        0,
        ...publications.map((p) => {
          const t = p.updatedAt || p.createdAt;
          return t ? new Date(t).getTime() : 0;
        })
      ),
    [publications]
  );

  const eventTime = useMemo(
    () =>
      Math.max(
        0,
        ...events.map((e) => {
          const t = e.updatedAt || e.createdAt || e.date;
          return t ? new Date(t).getTime() : 0;
        })
      ),
    [events]
  );

  const userTime = useMemo(
    () =>
      Math.max(
        0,
        ...users.map((u) => {
          const t = (u as { updatedAt?: string; createdAt?: string }).updatedAt || u.createdAt;
          return t ? new Date(t).getTime() : 0;
        })
      ),
    [users]
  );

  // Line 1: 4 Metric Cards sorted FIFO (most recently updated is in première loge)
  const stats = useMemo(() => {
    const list = [
      {
        id: "conferences",
        label: "Conferences",
        value: conferences.length,
        chip: conferences.filter((c) => isThisMonth(c.createdAt)).length,
        foot: "added this month",
        tab: "conferences" as const,
        lastUpdated: confTime,
      },
      {
        id: "publications",
        label: "Publications",
        value: publications.length,
        chip: published,
        foot: "published in journal",
        tab: "publications" as const,
        lastUpdated: pubTime,
      },
      {
        id: "upcoming-events",
        label: "Upcoming Events",
        value: upcoming.length,
        chip: weekAhead,
        foot: "in the next 7 days",
        tab: "agenda" as const,
        lastUpdated: eventTime,
      },
      {
        id: "users",
        label: "Users",
        value: users.length,
        chip: null,
        foot: `${admins} administrator${admins > 1 ? "s" : ""}`,
        tab: "users" as const,
        lastUpdated: userTime,
      },
    ];

    // FIFO / recency sort: highest timestamp comes first
    list.sort((a, b) => b.lastUpdated - a.lastUpdated);

    // Only display an active signal if genuinely modified in the last 24 hours
    const RECENT_24H = 24 * 3600 * 1000;
    return list.map((st, i) => {
      const isTop = i === 0;
      const hasRecent = st.lastUpdated > 0 && Date.now() - st.lastUpdated < RECENT_24H;
      return {
        ...st,
        hi: isTop,
        hasRecent,
        signalLabel: "Updated",
      };
    });
  }, [conferences, publications, events, users, upcoming, published, weekAhead, admins, confTime, pubTime, eventTime, userTime]);

  const areas = [s.aS1, s.aS2, s.aS3, s.aS4];

  const RECENT_24H = 24 * 3600 * 1000;
  const eventHasRecent = eventTime > 0 && Date.now() - eventTime < RECENT_24H;
  const pubHasRecent = pubTime > 0 && Date.now() - pubTime < RECENT_24H;
  const userHasRecent = userTime > 0 && Date.now() - userTime < RECENT_24H;

  // FIFO Line-by-Line:
  // Row 2: Publications moves to first slot (replacing Academic Activity) if updated or fresher
  const isPubFirst = pubHasRecent || pubTime > eventTime;

  // Row 3: Research Progress moves to first slot (replacing Community & Team) if updated or fresher
  const isProgressFirst = pubHasRecent || pubTime > userTime;

  const gridClass = cx(
    s.overviewGrid,
    isPubFirst && isProgressFirst && s.overviewGridBothFirst,
    isPubFirst && !isProgressFirst && s.overviewGridPubFirst,
    !isPubFirst && isProgressFirst && s.overviewGridProgressFirst
  );

  const next = upcoming[0];

  return (
    <>
      <PageHead title="Dashboard" sub="Plan, publish, and manage your academic portfolio with seamless workflow.">
        <button className={cx(s.btn, s.btnPrimary)} onClick={() => goTo("conferences", { action: "create" })}>
          <Plus /> New conference
        </button>
        <button className={cx(s.btn, s.btnOutline)} onClick={exportData}>
          <Download /> Export data
        </button>
      </PageHead>

      <div className={gridClass}>
        {stats.map((st, i) => (
          <div
            key={st.label}
            className={cx(s.card, s.statCard, st.hi && s.statCardHi, areas[i])}
            data-gsap="stat-card"
          >
            <div className={s.cardHead} style={{ marginBottom: 0, display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 6 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span className={s.statLabel}>{st.label}</span>
                {st.hasRecent && (
                  <span
                    className={s.signalBadge}
                    title={st.lastUpdated ? `Last updated: ${fmtDate(new Date(st.lastUpdated).toISOString())}` : "Recently active"}
                  >
                    <span className={s.signalDot}>
                      <span className={s.signalPing} />
                    </span>
                    <span>{st.signalLabel}</span>
                  </span>
                )}
              </div>
              <button className={s.arrowBtn} onClick={() => goTo(st.tab)} aria-label={`Open ${st.label}`}>
                <ArrowUpRight />
              </button>
            </div>
            <div className={s.statValue} data-counter-val={st.value}>
              {st.value}
            </div>
            <div className={s.statFoot}>
              {st.chip !== null && (
                <span className={s.trendChip}>
                  {st.chip}
                  <TrendingUp />
                </span>
              )}
              <span>{st.foot}</span>
            </div>
          </div>
        ))}

        {/* Row 2: Academic Activity Card */}
        {(() => {
          const academicCard = (
            <div key="academic-activity" className={cx(s.card, s.aAn)} data-gsap="chart-card">
              <div className={s.cardHead} style={{ marginBottom: 0 }}>
                <div>
                  <h3 className={s.cardTitle}>Academic Activity</h3>
                  <p className={s.cardSub}>Conferences, publications &amp; events — last 7 months</p>
                </div>
                <button className={s.arrowBtn} onClick={() => goTo("analytics")} aria-label="Analytics">
                  <ArrowUpRight />
                </button>
              </div>
              <PillBars data={activity} />
            </div>
          );

          const appointmentCard = (
            <div key="upcoming-appointment" className={cx(s.card, s.aRm)} data-gsap="feed-item" data-gsap-scroll="">
              <div className={s.cardHead} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <h3 className={s.cardTitle}>Next Upcoming Appointment</h3>
                  {eventHasRecent && (
                    <span className={s.signalBadge}>
                      <span className={s.signalDot}>
                        <span className={s.signalPing} />
                      </span>
                      <span>Updated</span>
                    </span>
                  )}
                </div>
                {next?.isEnded && (
                  <span className={cx(s.pill, s.pillDanger, s.pillEnded)}>Ended</span>
                )}
              </div>
              {next ? (
                <>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
                    <p className={s.reminderTitle}>{next.event?.title ?? next.conference?.title}</p>
                    {next.isEnded && (
                      <span className={cx(s.pill, s.pillDanger, s.pillEnded)} style={{ marginTop: 2 }}>
                        Ended
                      </span>
                    )}
                  </div>
                  <div className={s.reminderMeta}>
                    <span>
                      <CalendarClock /> {fmtDate(next.event?.date ?? next.conference?.date, { weekday: "long", day: "numeric", month: "long" })}
                    </span>
                    {next.event?.startTime && (
                      <span>
                        <Clock /> {next.event.startTime}
                        {next.event.endTime ? ` - ${next.event.endTime}` : ""}
                      </span>
                    )}
                    {(next.event?.location || next.conference?.location) && (
                      <span>
                        <MapPin /> {next.event?.location ?? next.conference?.location}
                      </span>
                    )}
                  </div>
                  <div className={s.reminderBtn} style={{ paddingTop: 18 }}>
                    {next.isEnded ? (
                      <button className={cx(s.btn, s.btnGhost, s.btnBlock)} onClick={() => goTo("agenda")} style={{ opacity: 0.85 }}>
                        <CalendarClock /> Event Ended · Open Agenda
                      </button>
                    ) : next.event?.link ? (
                      <a className={cx(s.btn, s.btnPrimary, s.btnBlock)} href={next.event.link} target="_blank" rel="noreferrer">
                        <Video /> Join
                      </a>
                    ) : (
                      <button className={cx(s.btn, s.btnPrimary, s.btnBlock)} onClick={() => goTo("agenda")}>
                        <CalendarClock /> Open Agenda
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <p className={s.reminderEmpty}>No appointments scheduled at the moment.</p>
                  <div className={s.reminderBtn} style={{ paddingTop: 18 }}>
                    <button className={cx(s.btn, s.btnPrimary, s.btnBlock)} onClick={() => goTo("agenda", { action: "create" })}>
                      <Plus /> Schedule
                    </button>
                  </div>
                </>
              )}
            </div>
          );

          const publicationsCard = (
            <div key="publications-list" className={cx(s.card, s.aPj)} data-gsap="feed-item" data-gsap-scroll="">
              <div className={s.cardHead} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <h3 className={s.cardTitle}>Publications</h3>
                  {pubHasRecent && (
                    <span className={s.signalBadge}>
                      <span className={s.signalDot}>
                        <span className={s.signalPing} />
                      </span>
                      <span>Updated</span>
                    </span>
                  )}
                </div>
                <button className={s.pillBtn} onClick={() => goTo("publications", { action: "create" })}>
                  <Plus /> New
                </button>
              </div>
              {publications.length === 0 ? (
                <p className={s.reminderEmpty}>Add your first article, working paper, or book chapter.</p>
              ) : (
                <div className={s.projList}>
                  {publications.slice(0, 5).map((p, i) => {
                    const meta = PUB_ICONS[i % PUB_ICONS.length];
                    const Icon = meta.icon;
                    return (
                      <button key={p.id} className={s.projItem} onClick={() => goTo("publications", { action: "edit", id: p.id })}>
                        <span className={s.projIcon} style={{ background: meta.bg, color: meta.fg }}>
                          <Icon />
                        </span>
                        <span className={s.projText}>
                          <span className={s.projTitle}>{p.title}</span>
                          <span className={s.projMeta}>
                            {[p.venue, p.year].filter(Boolean).join(" · ") || STATUS_META[p.status]?.label}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );

          const teamCard = (
            <div key="community-team" className={cx(s.card, s.aTm)} data-gsap="feed-item" data-gsap-scroll="">
              <div className={s.cardHead} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <h3 className={s.cardTitle}>Community &amp; Team</h3>
                  {userHasRecent && (
                    <span className={s.signalBadge}>
                      <span className={s.signalDot}>
                        <span className={s.signalPing} />
                      </span>
                      <span>Updated</span>
                    </span>
                  )}
                </div>
                <button className={s.pillBtn} onClick={() => goTo("users", { action: "create" })}>
                  <Plus /> Add
                </button>
              </div>
              <div className={s.teamList}>
                {users.slice(0, 4).map((u) => (
                  <div key={u.id} className={s.teamItem}>
                    <Avatar name={u.name} src={u.avatar} size="sm" />
                    <div className={s.teamText}>
                      <div className={s.teamName}>{u.name}</div>
                      <div className={s.teamMeta}>
                        Member since <b>{fmtDate(u.createdAt)}</b>
                      </div>
                    </div>
                    <span className={cx(s.pill, u.role === "admin" ? s.pillSuccess : s.pillWarn)}>
                      {u.role === "admin" ? "Admin" : "User"}
                    </span>
                  </div>
                ))}
                {users.length === 0 && <p className={s.reminderEmpty}>No registered users found.</p>}
              </div>
            </div>
          );

          const progressCard = (
            <div key="research-progress" className={cx(s.card, s.aPg)} data-gsap="gauge-card" data-gsap-scroll="">
              <div className={s.cardHead} style={{ marginBottom: 4, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <h3 className={s.cardTitle}>Research Progress</h3>
                  {pubHasRecent && (
                    <span className={s.signalBadge}>
                      <span className={s.signalDot}>
                        <span className={s.signalPing} />
                      </span>
                      <span>Updated</span>
                    </span>
                  )}
                </div>
              </div>
              <Gauge
                value={`${pct}%`}
                label="Published Papers"
                segments={[
                  { value: published, color: "var(--db-primary)" },
                  { value: review, color: "var(--db-primary-deep)" },
                  { value: working, color: "", striped: true },
                ]}
              />
              <div className={s.legend}>
                <span className={s.legendItem}>
                  <span className={s.legendDot} style={{ background: "var(--db-primary)" }} /> Published
                </span>
                <span className={s.legendItem}>
                  <span className={s.legendDot} style={{ background: "var(--db-primary-deep)" }} /> In Review
                </span>
                <span className={s.legendItem}>
                  <span className={cx(s.legendDot, s.barStriped)} /> Working papers
                </span>
              </div>
            </div>
          );

          return (
            <>
              {/* Row 2: FIFO order (Publications first if updated) */}
              {isPubFirst ? (
                <>
                  {publicationsCard}
                  {academicCard}
                  {appointmentCard}
                </>
              ) : (
                <>
                  {academicCard}
                  {appointmentCard}
                  {publicationsCard}
                </>
              )}

              {/* Row 3: FIFO order (Research Progress first if updated) */}
              {isProgressFirst ? (
                <>
                  {progressCard}
                  {teamCard}
                  <SessionTracker key="session-tracker" />
                </>
              ) : (
                <>
                  {teamCard}
                  {progressCard}
                  <SessionTracker key="session-tracker" />
                </>
              )}
            </>
          );
        })()}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Work-session stopwatch (persisted locally)                          */
/* ------------------------------------------------------------------ */
type TimerState = { running: boolean; startedAt: number | null; acc: number };
const TIMER_KEY = "jb_dash_timer";

function SessionTracker() {
  const [state, setState] = useState<TimerState>({ running: false, startedAt: null, acc: 0 });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(TIMER_KEY);
      if (raw) setState(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!state.running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [state.running]);

  const persist = (next: TimerState) => {
    setState(next);
    setNow(Date.now());
    localStorage.setItem(TIMER_KEY, JSON.stringify(next));
  };

  const elapsed = state.acc + (state.running && state.startedAt ? now - state.startedAt : 0);
  const sec = Math.floor(elapsed / 1000);
  const hh = String(Math.floor(sec / 3600)).padStart(2, "0");
  const mm = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");

  const toggle = () =>
    state.running
      ? persist({ running: false, startedAt: null, acc: elapsed })
      : persist({ running: true, startedAt: Date.now(), acc: state.acc });

  const stop = () => {
    if (elapsed > 0) toast.success(`Session recorded: ${hh}:${mm}:${ss}`);
    persist({ running: false, startedAt: null, acc: 0 });
  };

  return (
    <div className={cx(s.card, s.tracker, s.aTt)}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div className={s.trackerLabel}>Research Session</div>
        {state.running && (
          <span className={s.signalBadge} style={{ background: "rgba(59, 130, 246, 0.2)", color: "#60a5fa", borderColor: "rgba(96, 165, 250, 0.4)" }}>
            <span className={s.signalDot} style={{ background: "#60a5fa" }}>
              <span className={s.signalPing} style={{ background: "#60a5fa" }} />
            </span>
            <span>Live</span>
          </span>
        )}
      </div>
      <div className={s.trackerSub}>{state.running ? "In progress — stay focused" : "Time your research sessions"}</div>
      <div className={s.trackerTime}>
        {hh}:{mm}:{ss}
      </div>
      <div className={s.trackerBtns}>
        <button className={s.trackerBtn} onClick={toggle} aria-label={state.running ? "Pause" : "Start"}>
          {state.running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <button className={cx(s.trackerBtn, s.trackerStop)} onClick={stop} aria-label="Stop">
          <Square fill="currentColor" />
        </button>
      </div>
    </div>
  );
}

