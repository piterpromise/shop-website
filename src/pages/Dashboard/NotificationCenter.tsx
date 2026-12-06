import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import {
  ArrowRight,
  Bell,
  CalendarHeart,
  CheckCheck,
  Mail,
  RefreshCw,
  Scissors,
  Star,
} from "lucide-react";
import { fmtDay, useDash, type MessageReply, type TabId } from "./store";
import { cx } from "./ui";

type NotifCategory = "ALL" | "MESSAGE" | "FITTING" | "OTHER";

type NotifItem = {
  id: string;
  category: Exclude<NotifCategory, "ALL">;
  title: string;
  subtitle: string;
  meta: string;
  unread: boolean;
  tab: TabId;
  intent?: string;
};

export default function NotificationCenter({
  onNavigate,
}: {
  onNavigate: (tab: TabId, intent?: string) => void;
}) {
  const { data, update, notify } = useDash();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<NotifCategory>("ALL");
  const [syncing, setSyncing] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [coords, setCoords] = useState<{ top: number; right: number }>({ top: 72, right: 20 });

  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const syncingRef = useRef(false);

  const syncAllClientEmails = useCallback(
    async (silent = true) => {
      if (syncingRef.current) return;
      const targets = data.messages.filter((m) => m.email && m.email.includes("@")).slice(0, 6);
      if (targets.length === 0) {
        if (!silent) notify("Aucune conversation e-mail à synchroniser");
        return;
      }

      syncingRef.current = true;
      setSyncing(true);
      let totalNew = 0;

      for (const msg of targets) {
        try {
          const res = await fetch("/api/site/sync-replies", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              recordId: msg.id,
              clientEmail: msg.email,
              clientName: msg.name,
            }),
          });
          const json = (await res.json()) as {
            ok?: boolean;
            synced?: number;
            thread?: MessageReply[];
          };
          if ((json.synced ?? 0) > 0 && Array.isArray(json.thread)) {
            totalNew += json.synced ?? 0;
            const syncedThread = json.thread;
            setDismissedIds((prev) => prev.filter((id) => id !== `msg:${msg.id}`));
            update("messages", (l) =>
              l.map((x) => {
                if (x.id !== msg.id) return x;
                const byKey = new Map<string, MessageReply>();
                for (const item of x.thread ?? []) byKey.set(item.messageId || item.id, item);
                for (const item of syncedThread) byKey.set(item.messageId || item.id, item);
                const merged = Array.from(byKey.values()).sort((a, b) =>
                  a.sentAt.localeCompare(b.sentAt)
                );
                return { ...x, read: false, thread: merged };
              })
            );
            notify(`Nouvelle réponse e-mail de ${msg.name}`);
          }
        } catch {
          /* ignore transient error */
        }
      }

      syncingRef.current = false;
      setSyncing(false);
      if (!silent && totalNew === 0) {
        notify("Boîte synchronisée — aucun nouveau message");
      }
    },
    [data.messages, notify, update]
  );

  // Vérification initiale rapide (2s) puis toutes les 15s pour alerter quasi en temps réel
  useEffect(() => {
    const boot = window.setTimeout(() => {
      void syncAllClientEmails(true);
    }, 2000);
    const id = window.setInterval(() => {
      void syncAllClientEmails(true);
    }, 15000);
    return () => {
      window.clearTimeout(boot);
      window.clearInterval(id);
    };
  }, [syncAllClientEmails]);

  const notifications = useMemo<NotifItem[]>(() => {
    const items: NotifItem[] = [];

    // 1. Messages Conciergerie (non lus ou avec échanges récents)
    for (const m of data.messages) {
      const lastThread = m.thread && m.thread.length > 0 ? m.thread[m.thread.length - 1] : null;
      const isUnread = !m.read && !dismissedIds.includes(`msg:${m.id}`);
      const preview = lastThread
        ? `${lastThread.sender === "client" ? m.name : "Maison Incandescence"} : ${lastThread.text}`
        : m.subject;
      items.push({
        id: `msg:${m.id}`,
        category: "MESSAGE",
        title: m.name,
        subtitle: preview,
        meta: fmtDay(m.date),
        unread: isUnread,
        tab: "concierge",
        intent: `open:${m.id}`,
      });
    }

    // 2. Essayages en attente de confirmation
    for (const f of data.fittings) {
      if (f.status !== "EN_ATTENTE") continue;
      const id = `fit:${f.id}`;
      items.push({
        id,
        category: "FITTING",
        title: `Essayage · ${f.client}`,
        subtitle: `${fmtDay(f.date)} à ${f.time} · ${f.type}`,
        meta: "En attente",
        unread: !dismissedIds.includes(id),
        tab: "fittings",
      });
    }

    // 3. Avis clients en attente de modération
    for (const r of data.reviews) {
      if (r.published) continue;
      const id = `rev:${r.id}`;
      items.push({
        id,
        category: "OTHER",
        title: `Avis ${r.rating}/5 · ${r.client}`,
        subtitle: `${r.model} — « ${r.quote} »`,
        meta: "À publier",
        unread: !dismissedIds.includes(id),
        tab: "reviews",
      });
    }

    // 4. Commandes nécessitant un essayage
    for (const o of data.orders) {
      if (o.status !== "ESSAYAGE") continue;
      const id = `ord:${o.id}`;
      items.push({
        id,
        category: "OTHER",
        title: `Commande ${o.ref} · ${o.client}`,
        subtitle: `${o.creation} — Essayage requis`,
        meta: fmtDay(o.dueDate),
        unread: !dismissedIds.includes(id),
        tab: "orders",
      });
    }

    return items.sort((a, b) => Number(b.unread) - Number(a.unread));
  }, [data.fittings, data.messages, data.orders, data.reviews, dismissedIds]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const visibleItems = useMemo(() => {
    if (filter === "ALL") return notifications;
    return notifications.filter((n) => n.category === filter);
  }, [filter, notifications]);

  const updatePos = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    setCoords({
      top: rect.bottom + 10,
      right: Math.max(12, window.innerWidth - rect.right),
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePos();
    const onOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || btnRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", updatePos, { passive: true });
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", updatePos);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !panelRef.current) return;
    const panel = panelRef.current;
    const items = panel.querySelectorAll(".cd-notif-head, .cd-notif-tabs, .cd-notif-item");
    const tl = gsap.timeline({ defaults: { force3D: true } });
    tl.fromTo(
      panel,
      { opacity: 0, y: -10, scale: 0.95, transformOrigin: "top right" },
      { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: "power3.out", clearProps: "transform" }
    ).fromTo(
      items,
      { opacity: 0, y: 6 },
      { opacity: 1, y: 0, duration: 0.16, stagger: 0.018, ease: "power3.out", clearProps: "transform,opacity" },
      0.04
    );
    return () => {
      tl.kill();
    };
  }, [open]);

  const handleOpenNotif = (item: NotifItem) => {
    setDismissedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
    setOpen(false);
    onNavigate(item.tab, item.intent);
  };

  const markAllRead = () => {
    setDismissedIds(notifications.map((n) => n.id));
    if (data.messages.some((m) => !m.read)) {
      update("messages", (l) => l.map((m) => ({ ...m, read: true })));
    }
    notify("Toutes les notifications ont été marquées comme lues");
  };

  const getIcon = (cat: NotifItem["category"]) => {
    if (cat === "MESSAGE") return Mail;
    if (cat === "FITTING") return CalendarHeart;
    return Star;
  };

  const portalRoot =
    typeof document !== "undefined"
      ? document.querySelector(".cd-root") ?? document.body
      : null;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={cx("cd-icon-btn cd-notif-trigger", unreadCount > 0 && "has-unread")}
        onClick={() => setOpen((o) => !o)}
        aria-label="Centre de notifications"
        aria-expanded={open}
        title="Centre de notifications"
      >
        <Bell size={17} />
        {unreadCount > 0 && (
          <span className="cd-notif-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>
        )}
      </button>

      {open &&
        portalRoot &&
        createPortal(
          <div
            ref={panelRef}
            className="cd-notif-panel"
            style={{ top: coords.top, right: coords.right }}
            data-lenis-prevent
            role="dialog"
            aria-label="Centre de notifications"
          >
            <header className="cd-notif-head">
              <div className="cd-inline">
                <Bell size={15} />
                <strong>Notifications</strong>
                {unreadCount > 0 && <span className="cd-notif-pill">{unreadCount}</span>}
              </div>
              <div className="cd-inline">
                <button
                  type="button"
                  className={cx("cd-notif-action", syncing && "is-spinning")}
                  onClick={() => void syncAllClientEmails(false)}
                  disabled={syncing}
                  title="Vérifier les nouveaux e-mails clients"
                >
                  <RefreshCw size={12} />
                  <span>{syncing ? "Synchro…" : "Mails"}</span>
                </button>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="cd-notif-action"
                    onClick={markAllRead}
                    title="Tout marquer comme lu"
                  >
                    <CheckCheck size={12} />
                    <span>Tout lire</span>
                  </button>
                )}
              </div>
            </header>

            <div className="cd-notif-tabs">
              {(
                [
                  { id: "ALL", label: "Toutes" },
                  { id: "MESSAGE", label: "Messages" },
                  { id: "FITTING", label: "Essayages" },
                  { id: "OTHER", label: "Avis & Cmd" },
                ] as { id: NotifCategory; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={cx("cd-notif-tab", filter === t.id && "is-active")}
                  onClick={() => setFilter(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="cd-notif-list">
              {visibleItems.length === 0 ? (
                <div className="cd-notif-empty">
                  <Scissors size={18} />
                  <p>Aucune alerte dans cette catégorie.</p>
                </div>
              ) : (
                visibleItems.map((item) => {
                  const Icon = getIcon(item.category);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={cx("cd-notif-item", item.unread && "is-unread")}
                      onClick={() => handleOpenNotif(item)}
                    >
                      <span className={cx("cd-notif-ico", `is-${item.category.toLowerCase()}`)}>
                        <Icon size={14} />
                      </span>
                      <span className="cd-notif-copy">
                        <span className="cd-notif-top">
                          <strong>{item.title}</strong>
                          <small>{item.meta}</small>
                        </span>
                        <span className="cd-notif-sub">{item.subtitle}</span>
                      </span>
                      <span className="cd-notif-go" aria-hidden="true">
                        {item.unread && <i className="cd-notif-dot" />}
                        <ArrowRight size={13} />
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          portalRoot
        )}
    </>
  );
}
