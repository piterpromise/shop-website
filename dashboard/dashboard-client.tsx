"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Calendar,
  ChevronRight,
  Database,
  ExternalLink,
  HelpCircle,
  LayoutDashboard,
  LineChart,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Plus,
  Presentation,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import { toast } from "sonner";
import s from "./dashboard.module.css";
import { Avatar, cx } from "./ui";
import {
  DashboardContext,
  type AgendaEvent,
  type ContactMessage,
  type Conference,
  type DashUser,
  type DataKind,
  type Intent,
  type Publication,
  type TabId,
} from "./dashboard-context";
import { useAuth } from "@/components/site/auth-context";
import gsap from "gsap";
import {
  animateTabEntrance,
  initDashboardScrollAnimations,
  triggerBackArrowBounce,
  type NavDirection,
} from "./gsap-dashboard";

// Views
import { OverviewView } from "./overview-view";
import { ConferencesView } from "./conferences-view";
import { PublicationsView } from "./publications-view";
import { AgendaView } from "./agenda-view";
import { AnalyticsView } from "./analytics-view";
import { UsersView } from "./users-view";
import { SettingsView } from "./settings-view";
import { HelpView } from "./help-view";
import { MessagesView } from "./messages-view";

type Props = {
  initialConferences: Conference[];
  initialPublications: Publication[];
  initialEvents: AgendaEvent[];
  initialMessages?: ContactMessage[];
};

export function ModernDashboardClient({
  initialConferences,
  initialPublications,
  initialEvents,
  initialMessages = [],
}: Props) {
  const { user: authUser, setUser: setAuthUser, logout, ready, setAuthModalOpen } = useAuth();
  const [conferences, setConferences] = useState<Conference[]>(initialConferences);
  const [publications, setPublications] = useState<Publication[]>(initialPublications);
  const [events, setEvents] = useState<AgendaEvent[]>(initialEvents);
  const [messages, setMessages] = useState<ContactMessage[]>(initialMessages);
  const [users, setUsers] = useState<DashUser[]>([]);

  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [history, setHistory] = useState<TabId[]>([]);
  const [navDirection, setNavDirection] = useState<NavDirection>("forward");
  const [intent, setIntent] = useState<Intent>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const viewContainerRef = useRef<HTMLDivElement>(null);
  const backBtnRef = useRef<HTMLButtonElement>(null);
  const topbarRef = useRef<HTMLElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  // Dashboard luxury loader (Image 3) & offline status
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [dismissOfflineAlert, setDismissOfflineAlert] = useState(false);
  const loaderRef = useRef<HTMLDivElement>(null);

  // Global search & command palette
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // API caller with auth headers
  const api = useCallback(
    async <T = Record<string, unknown>>(url: string, method: string = "GET", body?: unknown): Promise<T> => {
      const headers: Record<string, string> = {};
      if (authUser?.id) headers["x-user-id"] = authUser.id;
      if (authUser?.token) headers["Authorization"] = `Bearer ${authUser.token}`;
      if (body) headers["Content-Type"] = "application/json";

      const res = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });

      const data = await res.json();
      if (!res.ok) {
        const err: any = new Error(data.error || "An error occurred");
        if (data.details) err.details = data.details;
        throw err;
      }
      return data as T;
    },
    [authUser]
  );

  // Image upload helper
  const upload = useCallback(
    async (file: File): Promise<string> => {
      const fd = new FormData();
      fd.append("file", file);
      const headers: Record<string, string> = {};
      if (authUser?.token) headers["Authorization"] = `Bearer ${authUser.token}`;
      if (authUser?.id) headers["x-user-id"] = authUser.id;

      const res = await fetch("/api/upload", { method: "POST", headers, body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      return data.url;
    },
    [authUser]
  );

  // Refresh single dataset
  const refresh = useCallback(
    async (kind: DataKind) => {
      try {
        if (kind === "conferences") {
          const d = await api<{ conferences: Conference[] }>("/api/conferences");
          if (Array.isArray(d.conferences)) setConferences(d.conferences);
        } else if (kind === "publications") {
          const d = await api<{ publications: Publication[] }>("/api/publications");
          if (Array.isArray(d.publications)) setPublications(d.publications);
        } else if (kind === "events") {
          const d = await api<{ events: AgendaEvent[] }>("/api/events");
          if (Array.isArray(d.events)) setEvents(d.events);
        } else if (kind === "users") {
          const d = await api<{ users: DashUser[] }>("/api/users");
          if (Array.isArray(d.users)) setUsers(d.users);
        } else if (kind === "messages") {
          const d = await api<{ messages: ContactMessage[] }>("/api/messages");
          if (Array.isArray(d.messages)) setMessages(d.messages);
        }
      } catch (err) {
        console.error("Refresh error:", err);
      }
    },
    [api]
  );

  // Initial load of users and messages if user is admin
  useEffect(() => {
    if (authUser && authUser.role === "admin") {
      refresh("users");
      refresh("messages");
    }
  }, [authUser, refresh]);

  // Real-time notifications for new messages (polling)
  useEffect(() => {
    if (!authUser) return;
    const interval = setInterval(() => {
      refresh("messages");
    }, 10000); // Poll every 10s
    return () => clearInterval(interval);
  }, [authUser, refresh]);


  // Detect new unread messages and show toast
  const prevMessagesRef = useRef(messages);
  useEffect(() => {
    const prev = prevMessagesRef.current;
    const prevUnreadIds = new Set(prev.filter(m => !m.read).map(m => m.id));
    const currentUnread = messages.filter(m => !m.read);
    
    // Find completely new unread messages
    const newUnread = currentUnread.filter(m => !prevUnreadIds.has(m.id));
    
    if (newUnread.length > 0 && prev.length > 0) { // Don't toast on initial load
      newUnread.forEach(msg => {
        toast.info(`New message from ${msg.firstName} ${msg.lastName}`, {
          description: msg.message.slice(0, 50) + "...",
          action: {
            label: "View",
            onClick: () => {
              goTo("messages");
            }
          }
        });
      });
    }
    
    prevMessagesRef.current = messages;
  }, [messages]);

  // Global keyboard shortcuts (Cmd+F / Ctrl+F for search)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const goTo = (tab: TabId, newIntent?: Intent) => {
    if (tab !== activeTab) {
      setNavDirection("forward");
      setHistory((prev) => [...prev, activeTab]);
    }
    setActiveTab(tab);
    if (newIntent !== undefined) setIntent(newIntent);
    setSidebarOpen(false);
  };

  const goBack = () => {
    setNavDirection("backward");
    if (backBtnRef.current) {
      triggerBackArrowBounce(backBtnRef.current);
    }
    setHistory((prev) => {
      if (prev.length === 0) {
        setActiveTab("overview");
        return [];
      }
      const nextHistory = [...prev];
      const previousTab = nextHistory.pop()!;
      setActiveTab(previousTab);
      return nextHistory;
    });
  };

  // Online / offline listeners & controlled loader dismissal (Image 3 wave bubbles)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const updateStatus = () => {
      setIsOffline(!navigator.onLine);
    };
    updateStatus();

    const handleOnline = () => {
      setIsOffline(false);
      toast.success("Connexion rétablie ! Vos données sont synchronisées.");
    };
    const handleOffline = () => {
      setIsOffline(true);
      setDismissOfflineAlert(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Standard animation showcase duration: 2.2s, max cap: 5.0s (per requirements)
    let finished = false;
    const finishLoader = () => {
      if (finished) return;
      finished = true;
      if (loaderRef.current) {
        gsap.to(loaderRef.current, {
          opacity: 0,
          scale: 0.98,
          duration: 0.45,
          ease: "power2.inOut",
          onComplete: () => {
            setDashboardLoading(false);
          },
        });
      } else {
        setDashboardLoading(false);
      }
    };

    const timer = setTimeout(finishLoader, 2200);
    const hardTimeout = setTimeout(finishLoader, 5000);

    return () => {
      clearTimeout(timer);
      clearTimeout(hardTimeout);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Signature GSAP entrance when activeTab changes — STRICTLY executed ONLY after dashboardLoading is false!
  useEffect(() => {
    if (dashboardLoading) return; // Do NOT animate during loading screen!

    if (viewContainerRef.current) {
      animateTabEntrance(viewContainerRef.current, activeTab, navDirection);
    }
    const cleanupScroll = initDashboardScrollAnimations(viewContainerRef.current);
    return () => {
      cleanupScroll();
    };
  }, [dashboardLoading, activeTab, navDirection]);

  // Topbar dynamic glass elevation on scroll
  useEffect(() => {
    const onScroll = () => {
      if (!topbarRef.current) return;
      if (window.scrollY > 20) {
        gsap.to(topbarRef.current, {
          boxShadow: "0 14px 34px -10px rgba(16, 24, 40, 0.12)",
          backdropFilter: "blur(14px)",
          border: "1px solid var(--db-line-strong)",
          duration: 0.3,
        });
      } else {
        gsap.to(topbarRef.current, {
          boxShadow: "none",
          backdropFilter: "none",
          border: "none",
          duration: 0.3,
        });
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Ensure body has data-dashboard-root and data-custom-bg to completely eliminate any checkerboard
  useEffect(() => {
    document.body.setAttribute("data-dashboard-root", "true");
    document.body.setAttribute("data-custom-bg", "true");
    return () => {
      document.body.removeAttribute("data-dashboard-root");
      document.body.removeAttribute("data-custom-bg");
    };
  }, []);

  // Sidebar item cascade on initial entrance (strictly after loader finishes!)
  useEffect(() => {
    if (dashboardLoading) return;
    if (sidebarRef.current) {
      const items = sidebarRef.current.querySelectorAll(`.${s.navItem}`);
      if (items.length) {
        gsap.fromTo(
          items,
          { opacity: 0, x: -25 },
          { opacity: 1, x: 0, duration: 0.5, stagger: 0.035, ease: "power2.out", delay: 0.05 }
        );
      }
    }
  }, [dashboardLoading]);

  const canGoBack = history.length > 0 || activeTab !== "overview";

  // Back button spring reveal when canGoBack becomes true
  useEffect(() => {
    if (canGoBack && backBtnRef.current) {
      gsap.fromTo(
        backBtnRef.current,
        { scale: 0.6, opacity: 0, rotate: -25 },
        { scale: 1, opacity: 1, rotate: 0, duration: 0.45, ease: "back.out(2)" }
      );
    }
  }, [canGoBack]);

  const clearIntent = () => setIntent(null);

  // Filtered search items across all datasets
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const res: { kind: "conf" | "pub" | "event"; id: string; title: string; sub: string }[] = [];
    conferences.forEach((c) => {
      if (c.title.toLowerCase().includes(q) || c.theme.toLowerCase().includes(q)) {
        res.push({ kind: "conf", id: c.id, title: c.title, sub: `Conference · ${c.theme}` });
      }
    });
    publications.forEach((p) => {
      if (p.title.toLowerCase().includes(q) || p.authors.toLowerCase().includes(q)) {
        res.push({ kind: "pub", id: p.id, title: p.title, sub: `Publication · ${p.authors}` });
      }
    });
    events.forEach((e) => {
      if (e.title.toLowerCase().includes(q)) {
        res.push({ kind: "event", id: e.id, title: e.title, sub: `Agenda · ${e.date}` });
      }
    });
    return res.slice(0, 8);
  }, [searchQuery, conferences, publications, events]);

  // Fallback / Gate for unauthenticated or non-admin users
  if (!ready) {
    return (
      <div className={s.loaderOverlay}>
        <div className={s.loaderAmbientGlow} />
        <div className={s.loaderContent}>
          <div className={s.loaderAvatarWrap}>
            <div className={s.loaderAvatarPulseRing} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/pics/me.jpg"
              alt="Administrateur"
              className={s.loaderAvatarImg}
            />
          </div>
          <div className={s.waveContainer}>
            <span className={cx(s.wavePill, s.wavePill1)} />
            <span className={cx(s.wavePill, s.wavePill2)} />
            <span className={cx(s.wavePill, s.wavePill3)} />
            <span className={cx(s.wavePill, s.wavePill4)} />
          </div>
          <div className={s.loaderGreeting}>Espace Administrateur</div>
          <div className={s.loaderStatus}>Vérification des accès sécurisés…</div>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <div className={s.gate}>
        <div className={s.gateCard}>
          <div className={s.emptyIcon} style={{ margin: "0 auto 16px" }}>
            <ShieldAlert size={28} />
          </div>
          <h2 className={s.cardTitle} style={{ fontSize: 24 }}>Restricted Access</h2>
          <p className={s.cardSub} style={{ marginTop: 8 }}>
            Please sign in with your administrator account to access the management dashboard.
          </p>
          <button className={cx(s.btn, s.btnPrimary, s.btnBlock)} onClick={() => setAuthModalOpen(true)}>
            Sign In
          </button>
          <Link href="/" className={cx(s.btn, s.btnGhost, s.btnBlock)} style={{ marginTop: 10 }}>
            Return to public site
          </Link>
        </div>
      </div>
    );
  }

  const contextValue = {
    me: authUser,
    setMe: setAuthUser,
    conferences,
    publications,
    events,
    messages,
    users,
    refresh,
    api,
    upload,
    goTo,
    goBack,
    canGoBack,
    intent,
    clearIntent,
  };

  const unreadMessagesCount = messages.filter((m) => !m.read).length;

  const navMenuItems = [
    { id: "overview" as TabId, label: "Dashboard", icon: LayoutDashboard },
    { id: "conferences" as TabId, label: "Conferences", icon: Presentation, badge: conferences.length },
    { id: "publications" as TabId, label: "Publications", icon: BookOpen, badge: publications.length },
    { id: "agenda" as TabId, label: "Agenda", icon: Calendar, badge: events.length },
    { id: "messages" as TabId, label: "Messages", icon: MessageSquare, badge: unreadMessagesCount || messages.length },
    { id: "analytics" as TabId, label: "Analytics", icon: LineChart },
    { id: "users" as TabId, label: "Team & Members", icon: Users, badge: users.length || undefined },
  ];

  const generalMenuItems = [
    { id: "settings" as TabId, label: "Settings", icon: Settings },
    { id: "help" as TabId, label: "Help Center", icon: HelpCircle },
  ];

  return (
    <DashboardContext.Provider value={contextValue}>
      <div className={s.root} data-dashboard-root="true" data-custom-bg="true">
        <div className={s.frame} data-custom-bg="true">
          {/* =========================================================
              SIDEBAR
             ========================================================= */}
          <aside ref={sidebarRef} className={cx(s.sidebar, sidebarOpen && s.sidebarOpen)}>
            {/* Brand */}
            <Link href="/" className={s.brand} title="Voir le site public">
              <span className={s.brandMark}>JB</span>
              <div className={s.brandText}>
                <span className={s.brandName}>Donezo</span>
                <span className={s.brandSub}>Jean Baptiste Tondji</span>
              </div>
              <button
                type="button"
                className={cx(s.iconBtn, s.iconBtnSm, s.closeSidebar)}
                onClick={() => setSidebarOpen(false)}
                aria-label="Close menu"
              >
                <X />
              </button>
            </Link>

            {/* Menu Section */}
            <div className={s.navGroupLabel}>Menu</div>
            <nav className={s.navList}>
              {navMenuItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    className={cx(s.navItem, isActive && s.navItemActive)}
                    onClick={() => goTo(item.id)}
                  >
                    {isActive && <span className={s.navIndicator} />}
                    <Icon className={s.navIcon} />
                    <span>{item.label}</span>
                    {item.badge !== undefined && <span className={s.navBadge}>{item.badge}</span>}
                  </button>
                );
              })}
            </nav>

            {/* General Section */}
            <div className={s.navGroupLabel}>General</div>
            <nav className={s.navList}>
              {generalMenuItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    className={cx(s.navItem, isActive && s.navItemActive)}
                    onClick={() => goTo(item.id)}
                  >
                    {isActive && <span className={s.navIndicator} />}
                    <Icon className={s.navIcon} />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <button className={cx(s.navItem, s.navDanger)} onClick={logout}>
                <LogOut className={s.navIcon} />
                <span>Log Out</span>
              </button>
            </nav>

            <div className={s.sidebarSpacer} />

            {/* Bottom App/Site Promo Card */}
            <div className={s.promoCard}>
              <div className={s.promoIcon}>
                <Sparkles size={16} />
              </div>
              <div className={s.promoTitle}>Public Site Live</div>
              <p className={s.promoText}>Review your modifications live on the public site.</p>
              <Link href="/" target="_blank" className={s.promoBtn}>
                <ExternalLink size={14} /> View Site
              </Link>
            </div>
          </aside>

          {/* Backdrop for mobile */}
          <div
            className={cx(s.backdrop, sidebarOpen && s.backdropOn)}
            onClick={() => setSidebarOpen(false)}
          />

          {/* =========================================================
              MAIN CONTENT CONTAINER
             ========================================================= */}
          <div className={s.main} data-custom-bg="true">
            {/* Topbar */}
            <header ref={topbarRef} className={s.topbar}>
              <button
                type="button"
                className={cx(s.iconBtn, s.menuBtn)}
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation menu"
              >
                <Menu />
              </button>

              {/* Back Button */}
              {canGoBack && (
                <button
                  ref={backBtnRef}
                  type="button"
                  className={cx(s.iconBtn, s.backBtn)}
                  onClick={goBack}
                  aria-label="Back to previous view"
                  title="Previous page"
                >
                  <ArrowLeft />
                </button>
              )}

              {/* Global Search Bar with Effect-21 */}
              <div className={s.searchWrap}>
                <div className={cx(s.searchEffect21Container, "input-effect")}>
                  <Search className={s.searchIconInside} />
                  <input
                    id="dashboard-global-search"
                    ref={searchInputRef}
                    type="text"
                    className={cx("effect-21", s.searchEffectInput, searchQuery ? "has-content" : "")}
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchOpen(true);
                    }}
                    onFocus={() => setSearchOpen(true)}
                    autoComplete="off"
                  />
                  <label htmlFor="dashboard-global-search" className={s.searchEffectLabel}>
                    Search tasks, conferences, papers…
                  </label>
                  <span className="focus-border">
                    <i></i>
                  </span>
                  <span className={s.kbdInside}>⌘F</span>
                </div>

                {searchOpen && searchQuery.trim() && (
                  <div className={s.searchResults}>
                    {searchResults.length === 0 ? (
                      <div className={s.searchEmpty}>No items found for this query</div>
                    ) : (
                      searchResults.map((r) => (
                        <button
                          key={`${r.kind}-${r.id}`}
                          className={s.searchResult}
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery("");
                            if (r.kind === "conf") goTo("conferences", { action: "edit", id: r.id });
                            if (r.kind === "pub") goTo("publications", { action: "edit", id: r.id });
                            if (r.kind === "event") goTo("agenda", { action: "edit", id: r.id });
                          }}
                        >
                          <span className={s.searchResultIcon}>
                            {r.kind === "conf" && <Presentation size={16} />}
                            {r.kind === "pub" && <BookOpen size={16} />}
                            {r.kind === "event" && <Calendar size={16} />}
                          </span>
                          <div className={s.searchResultText}>
                            <span className={s.searchResultTitle}>{r.title}</span>
                            <span className={s.searchResultMeta}>{r.sub}</span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Topbar Actions & User Card */}
              <div className={s.topbarRight}>
                <div className={s.iconBtnWrap}>
                  <button
                    type="button"
                    className={s.iconBtn}
                    onClick={() => setNotifOpen(!notifOpen)}
                    aria-label="Notifications"
                  >
                    <Bell />
                    {messages.filter((m) => !m.read).length > 0 && <span className={s.notifDot} />}
                  </button>

                  {notifOpen && (
                    <div className={s.popover}>
                      <div className={s.popoverTitle}>Notifications</div>
                      
                      {messages.filter((m) => !m.read).length > 0 ? (
                        messages
                          .filter((m) => !m.read)
                          .slice(0, 5) // Show top 5 unread
                          .map((m) => (
                            <div 
                              key={m.id} 
                              className={s.notifItem} 
                              onClick={() => {
                                setNotifOpen(false);
                                goTo("messages");
                              }}
                              style={{ cursor: "pointer" }}
                            >
                              <MessageSquare size={16} style={{ color: "var(--db-primary)", marginTop: 2 }} />
                              <div>
                                <div style={{ fontSize: 12.5, fontWeight: 600 }}>New message from {m.firstName}</div>
                                <div style={{ fontSize: 11, color: "var(--db-muted)" }}>Click to view</div>
                              </div>
                            </div>
                          ))
                      ) : (
                        <div className={s.notifItem}>
                          <ShieldAlert size={16} style={{ color: "var(--db-success)", marginTop: 2 }} />
                          <div>
                            <div style={{ fontSize: 12.5, fontWeight: 600 }}>No new notifications</div>
                            <div style={{ fontSize: 11, color: "var(--db-muted)" }}>You are all caught up!</div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <button type="button" className={s.userChip} onClick={() => goTo("settings")}>
                  <Avatar name={authUser.name} src={authUser.avatar} size="md" />
                  <div className={s.userMeta}>
                    <span className={s.userName}>{authUser.name}</span>
                    <span className={s.userEmail}>{authUser.email}</span>
                  </div>
                </button>
              </div>
            </header>

            {/* View Switching */}
            <main
              className={cx(s.content, activeTab === "agenda" && s.contentAgenda)}
              data-dashboard-root="true"
              data-custom-bg="true"
            >
              {/* Stylish Offline Synchronization Alert */}
              {isOffline && !dismissOfflineAlert && (
                <div className={s.offlineBanner} data-gsap="offline-alert">
                  <div className={s.offlineBannerLeft}>
                    <div className={s.offlineBannerIcon}>
                      <WifiOff size={18} />
                    </div>
                    <div>
                      <div className={s.offlineBannerTitle}>Offline Mode Active</div>
                      <div className={s.offlineBannerSub}>
                        You have full access to the Dashboard. Your changes will be automatically synchronized as soon as your internet connection is restored.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={s.offlineBannerDismiss}
                    onClick={() => setDismissOfflineAlert(true)}
                    title="Dismiss banner"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              <div
                ref={viewContainerRef}
                key={activeTab}
                style={{
                  width: "100%",
                  display: "flex",
                  flexDirection: "column",
                  flex: "1 1 0",
                  minHeight: 0,
                  height: activeTab === "agenda" ? "100%" : undefined,
                  maxHeight: activeTab === "agenda" ? "100%" : undefined,
                  overflow: activeTab === "agenda" ? "hidden" : undefined,
                }}
              >
                {activeTab === "overview" && <OverviewView />}
                {activeTab === "conferences" && <ConferencesView />}
                {activeTab === "publications" && <PublicationsView />}
                {activeTab === "agenda" && <AgendaView />}
                {activeTab === "messages" && <MessagesView />}
                {activeTab === "analytics" && <AnalyticsView />}
                {activeTab === "users" && <UsersView />}
                {activeTab === "settings" && <SettingsView />}
                {activeTab === "help" && <HelpView />}
              </div>
            </main>
          </div>
        </div>

        {/* Dashboard Luxury Loading Screen (Image 3) */}
        {dashboardLoading && (
          <div ref={loaderRef} className={s.loaderOverlay}>
            <div className={s.loaderAmbientGlow} />
            <div className={s.loaderContent}>
              {/* Circular Admin Portrait with subtle luxury ring */}
              <div className={s.loaderAvatarWrap}>
                <div className={s.loaderAvatarPulseRing} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={authUser?.avatar || "/images/pics/me.jpg"}
                  alt={authUser?.name || "Administrateur"}
                  className={s.loaderAvatarImg}
                />
              </div>

              {/* Exact replica of the 4 vertical pill bubbles from Image 3 */}
              <div className={s.waveContainer}>
                <span className={cx(s.wavePill, s.wavePill1)} />
                <span className={cx(s.wavePill, s.wavePill2)} />
                <span className={cx(s.wavePill, s.wavePill3)} />
                <span className={cx(s.wavePill, s.wavePill4)} />
              </div>

              <div className={s.loaderGreeting}>
                Welcome, {authUser?.name || "Administrator"}
              </div>
              <div className={s.loaderStatus}>
                {isOffline
                  ? "Unstable network connection — Offline mode active…"
                  : "Securely loading your administration workspace…"}
              </div>

              {isOffline && (
                <div className={s.loaderOfflineAlert}>
                  <WifiOff size={14} /> Offline Mode Detected
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardContext.Provider>
  );
}

