import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  Expand,
  Lock,
  LockOpen,
  MessageSquare,
  MoreVertical,
  Pencil,
  Plus,
  Scissors,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { getOrSetCache, CACHE_KEYS, TTL } from "@/lib/cache/cache-service";
import { cache } from "@/lib/cache/redis";
import { PillSelect, Segment, cx } from "../ui";
import { CATEGORY_LABEL, STEP_LABEL, STEPS, daysUntil, euro, fmtDay, isoDay, useDash, type Category, type Step, type TabId } from "../store";

type Period = "season" | "month" | "week";

export default function Overview() {
  const { data, update, goTo, notify, privateMode, setPrivateMode } = useDash();
  const [shownPrivate, setShownPrivate] = useState(privateMode);
  const bentoRef = useRef<HTMLElement>(null);
  const isFirstRevealRef = useRef(true);
  const money = (n: number) => (shownPrivate ? "• • • •" : euro(n));
  const today = new Date();

  useLayoutEffect(() => {
    if (privateMode === shownPrivate) return;
    const root = bentoRef.current;
    if (!root) {
      setShownPrivate(privateMode);
      return;
    }

    const targets = root.querySelectorAll<HTMLElement>("[data-money]");
    const lockEmblem = root.querySelector<HTMLElement>(".cd-lock-emblem");
    gsap.killTweensOf(targets);

    if (lockEmblem) {
      gsap.fromTo(
        lockEmblem,
        { scale: 0.9 },
        { scale: 1, duration: 0.44, ease: "elastic.out(1, 0.55)", overwrite: "auto" },
      );
    }

    if (targets.length === 0) {
      setShownPrivate(privateMode);
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => setShownPrivate(privateMode),
    });

    tl.to(targets, {
      y: privateMode ? -10 : 10,
      opacity: 0,
      scale: 0.92,
      filter: "blur(6px)",
      duration: 0.19,
      stagger: 0.025,
      ease: "power2.in",
    });

    return () => {
      tl.kill();
    };
  }, [privateMode, shownPrivate]);

  useLayoutEffect(() => {
    if (isFirstRevealRef.current) {
      isFirstRevealRef.current = false;
      return;
    }
    const root = bentoRef.current;
    if (!root) return;

    const targets = root.querySelectorAll<HTMLElement>("[data-money]");
    if (targets.length === 0) return;

    gsap.killTweensOf(targets);
    gsap.fromTo(
      targets,
      {
        y: shownPrivate ? 10 : -10,
        opacity: 0,
        scale: 0.92,
        filter: "blur(6px)",
      },
      {
        y: 0,
        opacity: 1,
        scale: 1,
        filter: "blur(0px)",
        duration: 0.36,
        stagger: 0.028,
        ease: "back.out(1.45)",
        clearProps: "transform,opacity,filter",
      },
    );
  }, [shownPrivate]);

  const unreadMessages = useMemo(() => data.messages.filter((m) => !m.read).length, [data.messages]);

  /* ---------------- Dossier mis en avant ---------------- */
  const activeOrders = data.orders.filter((o) => o.status !== "LIVREE");
  const [orderId, setOrderId] = useState(activeOrders[0]?.id ?? "");
  const order = data.orders.find((o) => o.id === orderId) ?? activeOrders[0];
  const [orderMode, setOrderMode] = useState<"cash" | "remind">("cash");

  const collect = () => {
    if (!order) return;
    if (orderMode === "remind") return notify(`Relance envoyée à ${order.client} (${order.email})`);
    const rest = order.total - order.deposit;
    if (rest <= 0) return notify("Ce dossier est déjà entièrement réglé", "warn");
    const amount = Math.min(500, rest);
    update("orders", (list) => list.map((o) => (o.id === order.id ? { ...o, deposit: o.deposit + amount } : o)));
    notify(`Acompte de ${euro(amount)} € encaissé — ${order.ref}`);
  };

  /* ---------------- Finances ---------------- */
  const [period, setPeriod] = useState<Period>("season");
  const [period2, setPeriod2] = useState<Period>("season");

  const prevOrderIdRef = useRef<string | undefined>(order?.id);
  const prevPeriodRef = useRef<Period>(period);
  const prevPeriod2Ref = useRef<Period>(period2);

  // Synchronise GSAP l'apparition du texte avec la sélection dans le menu déroulant
  const revealSelectionTexts = (cardSelector: string, targetSelector: string, accentSelector?: string) => {
    const card = bentoRef.current?.querySelector<HTMLElement>(cardSelector);
    if (!card) return;
    const targets = card.querySelectorAll<HTMLElement>(targetSelector);
    if (targets.length > 0) {
      gsap.killTweensOf(targets);
      gsap.fromTo(
        targets,
        { opacity: 0, y: 9, filter: "blur(5px)" },
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration: 0.38,
          stagger: 0.036,
          ease: "power3.out",
          clearProps: "transform,opacity,filter",
        },
      );
    }
    if (accentSelector) {
      const accentEl = card.querySelector<HTMLElement>(accentSelector);
      if (accentEl) {
        gsap.fromTo(
          accentEl,
          { scale: 0.88, filter: "brightness(1.35)" },
          { scale: 1, filter: "brightness(1)", duration: 0.45, ease: "back.out(1.6)", clearProps: "transform,filter", overwrite: "auto" },
        );
      }
    }
  };

  useLayoutEffect(() => {
    if (prevOrderIdRef.current === order?.id) return;
    prevOrderIdRef.current = order?.id;
    revealSelectionTexts(".cd-a-card", "[data-order-anim]", ".cd-card-chip");
  }, [order?.id]);

  useLayoutEffect(() => {
    if (prevPeriodRef.current === period) return;
    prevPeriodRef.current = period;
    revealSelectionTexts(".cd-fin-revenue", "[data-fin-anim]");
  }, [period]);

  useLayoutEffect(() => {
    if (prevPeriod2Ref.current === period2) return;
    prevPeriod2Ref.current = period2;
    revealSelectionTexts(".cd-fin-deposits", "[data-fin-anim]");
  }, [period2]);
  const inPeriod = (due: string, p: Period) => p === "season" || Math.abs(daysUntil(due)) <= (p === "month" ? 30 : 7);
  const revenueOrders = data.orders.filter((o) => inPeriod(o.dueDate, period));
  const revenue = revenueOrders.reduce((s, o) => s + o.total, 0);
  const depositsOrders = data.orders.filter((o) => inPeriod(o.dueDate, period2));
  const deposits = depositsOrders.reduce((s, o) => s + o.deposit, 0);
  const depositsExpected = depositsOrders.reduce((s, o) => s + o.total, 0);
  const collectionRate = depositsExpected > 0 ? Math.min(100, Math.round((deposits / depositsExpected) * 100)) : 0;
  const periodOpts = [
    { value: "season" as Period, label: "Saison" },
    { value: "month" as Period, label: "Mensuel" },
    { value: "week" as Period, label: "Hebdo" },
  ];

  /* ---------------- Capacité ---------------- */
  const capacity = Math.min(100, Math.round((activeOrders.length / 8) * 100));
  const R = 46;
  const C = 2 * Math.PI * R;

  /* ---------------- Prochaine livraison ---------------- */
  const next = [...activeOrders].filter((o) => daysUntil(o.dueDate) >= 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const nextDays = next ? daysUntil(next.dueDate) : 0;
  const stepIdx = next ? STEPS.indexOf(next.step) : 0;
  const filledDots = Math.round(((stepIdx + 1) / STEPS.length) * 30);

  /* ---------------- Ligne Mariée ---------------- */
  const bridal = data.orders.filter((o) => /mari|céleste|éternité/i.test(o.creation)).reduce((s, o) => s + o.total, 0);
  const wave = useMemo(() => {
    const pts = Array.from({ length: 40 }, (_, i) => {
      const y = 34 + Math.sin(i * 0.55) * 10 + Math.sin(i * 1.7) * 6 - i * 0.35;
      return `${(i / 39) * 300},${y.toFixed(1)}`;
    });
    return `M${pts.join(" L")}`;
  }, []);

  /* ---------------- Revenus par ligne ---------------- */
  const [year, setYear] = useState<"2026" | "2025">("2026");
  const byCat = useMemo(() => {
    const factor = year === "2026" ? 1 : 0.78;
    const base: Record<Category, number> = { MARIEE: 0, GALA: 0, COCKTAIL: 0, CORTEGE: 0 };
    data.orders.forEach((o) => {
      const c = data.creations.find((cr) => o.creation.startsWith(cr.title.split(" ×")[0]));
      const cat: Category = c?.category ?? (/cortège/i.test(o.creation) ? "CORTEGE" : "MARIEE");
      base[cat] += o.total;
    });
    data.creations.forEach((c) => (base[c.category] += c.price * 2));
    return (Object.keys(base) as Category[]).map((k) => ({ k, v: Math.round(base[k] * factor) })).sort((a, b) => b.v - a.v);
  }, [data, year]);

  /* ---------------- Gestionnaire d'atelier ---------------- */
  const [q, setQ] = useState("");
  const [kinds, setKinds] = useState({ orders: true, fittings: true, messages: true });
  const [metric, setMetric] = useState(0);
  const [stepPick, setStepPick] = useState<Step>("BRODERIE");
  const [syncing, setSyncing] = useState(false);
  const [cacheInfo, setCacheInfo] = useState<string | null>(null);

  const results = useMemo(() => {
    const lq = q.trim().toLowerCase();
    if (!lq) return [];
    const r: { id: string; tab: TabId; title: string; sub: string }[] = [];
    if (kinds.orders) data.orders.filter((o) => `${o.ref} ${o.client} ${o.creation}`.toLowerCase().includes(lq)).forEach((o) => r.push({ id: o.id, tab: "orders", title: `${o.ref} · ${o.client}`, sub: o.creation }));
    if (kinds.fittings) data.fittings.filter((f) => `${f.client} ${f.type} ${f.salon}`.toLowerCase().includes(lq)).forEach((f) => r.push({ id: f.id, tab: "fittings", title: f.client, sub: `${f.type} — ${fmtDay(f.date)} ${f.time}` }));
    if (kinds.messages) data.messages.filter((m) => `${m.name} ${m.subject}`.toLowerCase().includes(lq)).forEach((m) => r.push({ id: m.id, tab: "concierge", title: m.name, sub: m.subject }));
    return r.slice(0, 6);
  }, [q, kinds, data]);

  const metrics = [
    { label: "Panier moyen", unit: "€", value: Math.round(data.orders.reduce((s, o) => s + o.total, 0) / Math.max(1, data.orders.length)), bars: data.orders.map((o) => o.total) },
    { label: "Heures / création", unit: "h", value: Math.round(data.creations.reduce((s, c) => s + c.hours, 0) / Math.max(1, data.creations.length)), bars: data.creations.map((c) => c.hours) },
    { label: "Acompte moyen", unit: "€", value: Math.round(data.orders.reduce((s, o) => s + o.deposit, 0) / Math.max(1, data.orders.length)), bars: data.orders.map((o) => o.deposit) },
  ];
  const m = metrics[metric];
  const barsMax = Math.max(...m.bars, 1);
  const bars = Array.from({ length: 14 }, (_, i) => m.bars[i % m.bars.length] * (0.55 + ((i * 37) % 45) / 100));

  const syncCache = async () => {
    setSyncing(true);
    await cache.delPattern("couture:*");
    const res = await getOrSetCache(CACHE_KEYS.STATS_KPIS, async () => ({ revenue, deposits, at: Date.now() }), TTL.KPIS);
    const hit = await getOrSetCache(CACHE_KEYS.STATS_KPIS, async () => ({ revenue, deposits, at: Date.now() }), TTL.KPIS);
    setCacheInfo(`PostgreSQL ${res.latencyMs} ms → Redis ${hit.latencyMs} ms`);
    setSyncing(false);
    notify("Cache Redis resynchronisé depuis PostgreSQL");
  };

  /* ---------------- Satisfaction ---------------- */
  const QUESTIONS = ["Comment s'est passé le dernier essayage ?", "Les délais de confection sont-ils tenus ?", "L'accueil en salon privé était-il parfait ?"];
  const [qIdx, setQIdx] = useState(0);
  const [voted, setVoted] = useState<number | null>(null);
  const votes = data.satisfaction;
  const total = votes.reduce((s, v) => s + v, 0);
  const avg = total ? (votes.reduce((s, v, i) => s + v * (i + 1), 0) / total).toFixed(1) : "—";

  const vote = (i: number) => {
    setVoted(i);
    update("satisfaction", (v) => v.map((n, k) => (k === i ? n + 1 : n)));
    notify("Merci, votre retour a été enregistré");
  };

  const exportReport = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), ...data }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `atelier-soie-couture-${isoDay(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Rapport de l'atelier exporté");
  };

  const todayFittings = data.fittings.filter((f) => f.date === isoDay(today) && f.status !== "ANNULE").length;
  const firstName = data.profile.name.split(" ")[0];

  return (
    <>
      {/* ============================ HERO ============================ */}
      <section className="cd-hero" data-anim>
        <div className="cd-hero-left">
          <div className="cd-date-circle">{today.getDate()}</div>
          <div className="cd-date-text">
            <span>{today.toLocaleDateString("fr-FR", { weekday: "short" })},</span>
            <span>{today.toLocaleDateString("fr-FR", { month: "long" })}</span>
          </div>
          <span className="cd-vsep" />
          <button type="button" className="cd-btn cd-btn-accent cd-btn-lg" onClick={() => goTo("fittings")}>
            Voir mes essayages <ArrowRight size={17} />
          </button>
          <button type="button" className="cd-icon-btn cd-icon-btn-lg cd-has-dot" data-dot={todayFittings > 0 || undefined} onClick={() => goTo("fittings", "today")} aria-label="Essayages du jour">
            <CalendarDays size={18} />
          </button>
        </div>

        <div className="cd-hero-right">
          <button
            type="button"
            className="cd-cockpit-pill"
            onClick={() => goTo("orders")}
            title="Voir les commandes en confection"
          >
            <Scissors size={15} />
            <span><strong>{activeOrders.length}</strong> confections</span>
          </button>

          <button
            type="button"
            className={cx("cd-cockpit-pill", unreadMessages > 0 && "has-alert")}
            onClick={() => goTo("concierge")}
            title="Consulter les demandes VIP non lues"
          >
            <MessageSquare size={15} />
            <span><strong>{unreadMessages}</strong> VIP</span>
          </button>

          <button
            type="button"
            className="cd-btn cd-btn-dark cd-cockpit-btn"
            onClick={() => goTo("orders", "create")}
            title="Ouvrir une nouvelle commande sur-mesure"
          >
            <Plus size={15} />
            <span>Nouvelle Confection</span>
          </button>
        </div>
      </section>

      {/* ============================ BENTO ============================ */}
      <section ref={bentoRef} className={cx("cd-bento", shownPrivate && "is-private")}>
        {/* Colonne d'actions */}
        <div className="cd-a-side" data-anim>
          <button type="button" className="cd-side-pill" onClick={() => goTo("orders", "create")} aria-label="Nouvelle commande">
            <Plus size={18} />
          </button>
          <button type="button" className="cd-icon-btn cd-icon-btn-lg" onClick={exportReport} aria-label="Exporter le rapport">
            <Share2 size={17} />
          </button>
        </div>

        {/* Dossier en cours (Carte Atelier Obsidian — distincte des KPI Finances) */}
        <article className="cd-card cd-a-card" data-anim>
          <div className="cd-row-between cd-card-top">
            <div className="cd-card-emblem">
              <span className="cd-card-chip" aria-hidden="true" />
              <span className="cd-card-brand">SOIE&nbsp;·&nbsp;COUTURE</span>
            </div>
            {activeOrders.length > 0 && (
              <PillSelect
                value={order?.id ?? ""}
                onChange={setOrderId}
                options={activeOrders.map((o) => ({ value: o.id, label: `Dossier ${o.ref.split("-").pop() ?? o.ref}` }))}
              />
            )}
          </div>
          {order ? (
            <>
              <div className="cd-card-mid">
                <div className="cd-card-meta">
                  <span className="cd-card-creation" data-order-anim>
                    {order.creation}
                  </span>
                  <span className="cd-card-client" data-order-anim>
                    {order.client || "Cliente privée"} · <em>{STEP_LABEL[order.step]}</em>
                  </span>
                </div>
                <div className="cd-card-plate">
                  <div className="cd-card-number" data-order-anim>
                    <span>••••</span> {order.ref.split("-").pop() ?? order.ref.slice(-3)}
                  </div>
                  <span className="cd-card-seal">SUR-MESURE</span>
                </div>
                <Segment
                  value={orderMode}
                  onChange={setOrderMode}
                  options={[
                    { value: "cash", label: "Encaisser" },
                    { value: "remind", label: "Relancer" },
                  ]}
                />
              </div>
              <div className="cd-row-between cd-card-foot">
                <div className="cd-card-balance" data-order-anim>
                  <small>Solde restant</small>
                  <div className="cd-money">
                    <em>€</em>{" "}
                    <span className="cd-money-val" data-money>
                      {money(order.total - order.deposit)}
                    </span>
                  </div>
                </div>
                <div className="cd-card-actions">
                  <button type="button" className="cd-btn cd-card-cta cd-btn-sm" onClick={collect}>
                    {orderMode === "cash" ? "+ 500 €" : "Envoyer"}
                  </button>
                  <button type="button" className="cd-card-edit" onClick={() => goTo("orders", `open:${order.id}`)}>
                    <Pencil size={13} />
                    <span>Modifier le dossier</span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <p className="cd-card-empty">Aucun dossier actif.</p>
          )}
        </article>

        {/* Finances */}
        <div className="cd-a-rev">
          <article className="cd-card cd-card-tight cd-fin-card cd-fin-revenue" data-anim>
            <div className="cd-row-between">
              <div className="cd-fin-head">
                <span className="cd-round-ico cd-round-ico-accent">
                  <TrendingUp size={15} />
                </span>
                <span className="cd-fin-label">Chiffre d&apos;affaires</span>
              </div>
              <PillSelect value={period} onChange={setPeriod} options={periodOpts} />
            </div>

            <div className="cd-fin-val-wrap" data-fin-anim>
              <div className="cd-money cd-fin-money">
                <em>€</em>{" "}
                <span className="cd-money-val" data-money>
                  {money(revenue)}
                </span>
              </div>
              <small className="cd-muted">Volume confection sur-mesure</small>
            </div>

            <div className="cd-fin-foot">
              <div className="cd-fin-bar" aria-hidden="true">
                <i style={{ width: `${Math.min(100, Math.max(18, revenueOrders.length * 16))}%` }} />
              </div>
              <div className="cd-row-between">
                <small className="cd-muted" data-fin-anim>
                  {revenueOrders.length} {revenueOrders.length > 1 ? "dossiers" : "dossier"}
                </small>
                <span className="cd-fin-pill-tag">Confection</span>
              </div>
            </div>
          </article>

          <article className="cd-card cd-card-tight cd-fin-card cd-fin-deposits" data-anim>
            <div className="cd-row-between">
              <div className="cd-fin-head">
                <span className="cd-round-ico cd-round-ico-ok">
                  <Wallet size={15} />
                </span>
                <span className="cd-fin-label">Acomptes encaissés</span>
              </div>
              <PillSelect value={period2} onChange={setPeriod2} options={periodOpts} />
            </div>

            <div className="cd-fin-val-wrap" data-fin-anim>
              <div className="cd-money cd-fin-money">
                <em>€</em>{" "}
                <span className="cd-money-val" data-money>
                  {money(deposits)}
                </span>
              </div>
              <small className="cd-muted">{collectionRate}% du montant engagé</small>
            </div>

            <div className="cd-fin-foot">
              <div className="cd-fin-bar is-ok" aria-hidden="true">
                <i style={{ width: `${collectionRate}%` }} />
              </div>
              <div className="cd-row-between">
                <small className="cd-muted">Suivi règlements</small>
                <button type="button" className="cd-link cd-fin-link" onClick={() => goTo("orders")}>
                  Voir les commandes <ArrowUpRight size={13} />
                </button>
              </div>
            </div>
          </article>
        </div>

        {/* Mode privé (Toggle cadenas 3D synchronisé) */}
        <button
          type="button"
          className={cx("cd-card cd-a-lock cd-lock", privateMode && "is-on")}
          onClick={() => setPrivateMode(!privateMode)}
          data-anim
          aria-pressed={privateMode}
          aria-label={privateMode ? "Afficher les montants" : "Activer le mode privé"}
        >
          <span className="cd-lock-status">
            <i aria-hidden="true" />
            {privateMode ? "Actif" : "Public"}
          </span>

          <span className="cd-lock-emblem" aria-hidden="true">
            <span className="cd-lock-roller-viewport">
              <LockOpen size={19} strokeWidth={1.85} className="cd-lock-icon icon-unlocked" />
              <Lock size={19} strokeWidth={1.85} className="cd-lock-icon icon-locked" />
            </span>
          </span>

          <span className="cd-lock-copy">
            <strong>{privateMode ? "Montants masqués" : "Mode privé"}</strong>
            <small>{privateMode ? "Cliquer pour révéler" : "Voiler les sommes"}</small>
          </span>
        </button>

        {/* Anneau de capacité */}
        <div className="cd-a-ring" data-anim>
          <div className="cd-ring">
            <svg viewBox="0 0 110 110" aria-hidden>
              <circle cx="55" cy="55" r={R} className="cd-ring-track" />
              <circle cx="55" cy="55" r={R} className="cd-ring-value" strokeDasharray={`${(capacity / 100) * C} ${C}`} />
            </svg>
            <div>
              <strong>{capacity}%</strong>
              <small>Capacité</small>
            </div>
          </div>
        </div>

        {/* Prochaine livraison */}
        <article className="cd-card cd-a-days" data-anim>
          <span className="cd-round-ico">
            <Clock3 size={15} />
          </span>
          <h3 className="cd-big">{next ? `${nextDays} jour${nextDays > 1 ? "s" : ""}` : "—"}</h3>
          <small className="cd-muted">{next ? `${next.client.split(" ")[0]} · ${STEP_LABEL[next.step]}` : "Aucune livraison prévue"}</small>
          <div className="cd-dots" aria-label={`Avancement ${filledDots}/30`}>
            {Array.from({ length: 30 }, (_, i) => (
              <i key={i} className={cx(i < filledDots && "is-on")} />
            ))}
          </div>
        </article>

        {/* Saison */}
        <article className="cd-card cd-a-season" data-anim>
          <span className="cd-round-ico">
            <Sparkles size={15} />
          </span>
          <div className="cd-season">
            <span className="cd-season-tag is-current" style={{ top: "22%" }}>
              2026
            </span>
            <span className="cd-season-tag" style={{ top: "52%" }}>
              2025
            </span>
            <i className="cd-season-line" />
          </div>
        </article>

        {/* Ligne Mariée */}
        <article className="cd-card cd-a-stock" data-anim>
          <div className="cd-row-between">
            <span className="cd-round-ico">
              <Zap size={15} />
            </span>
            <div className="cd-money cd-money-lg">
              <em>€</em>{" "}
              <span className="cd-money-val" data-money>
                {money(bridal)}
              </span>
            </div>
          </div>
          <svg className="cd-wave" viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden>
            <path d={wave} />
          </svg>
          <div className="cd-row-between cd-align-end">
            <div>
              <h3 className="cd-h3">Ligne Mariée</h3>
              <small className="cd-muted">Céleste & Éternité</small>
            </div>
            <span className="cd-trend">+ 9,3%</span>
          </div>
        </article>

        {/* Revenus par ligne */}
        <article className="cd-card cd-a-prof" data-anim>
          <div className="cd-row-between">
            <h3 className="cd-h3">Revenus par ligne</h3>
            <PillSelect value={year} onChange={setYear} options={[{ value: "2026", label: "2026" }, { value: "2025", label: "2025" }]} />
          </div>
          <div className="cd-circles">
            {byCat.map((c, i) => (
              <div key={c.k} className={`cd-circle cd-circle-${i}`} title={CATEGORY_LABEL[c.k]}>
                <span>
                  <em>€</em>
                  <span className="cd-money-val" data-money>
                    {shownPrivate ? "•••" : `${(c.v / 1000).toFixed(1).replace(".", ",")}K`}
                  </span>
                </span>
                <small>{CATEGORY_LABEL[c.k]}</small>
              </div>
            ))}
          </div>
        </article>

        {/* Gestionnaire d'atelier */}
        <article className="cd-card cd-a-act" data-anim>
          <div className="cd-row-between">
            <h3 className="cd-h3">Gestionnaire d'atelier</h3>
            <div className="cd-inline">
              <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => goTo("settings")} aria-label="Options">
                <MoreVertical size={15} />
              </button>
              <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => goTo("orders")} aria-label="Agrandir">
                <Expand size={14} />
              </button>
              <button type="button" className="cd-pill-btn" onClick={() => setKinds({ orders: true, fittings: true, messages: true })}>
                <SlidersHorizontal size={13} /> Filtres
              </button>
            </div>
          </div>

          <div className="cd-act-toolbar">
            <div className="cd-field cd-field-sm">
              <span className="cd-field-icon">
                <Search size={15} />
              </span>
              <div className="input-effect">
                <input className={cx("effect-21", q && "has-content")} value={q} placeholder="" aria-label="Rechercher dans l'activité" onChange={(e) => setQ(e.target.value)} />
                <label>Rechercher dans l'activité…</label>
                <span className="focus-border">
                  <i />
                </span>
              </div>
            </div>
            <div className="cd-tags">
              {(
                [
                  ["orders", "Commandes"],
                  ["fittings", "Essayages"],
                  ["messages", "Messages"],
                ] as const
              ).map(([k, label]) => (
                <button key={k} type="button" className={cx("cd-tag", kinds[k] && "is-on")} onClick={() => setKinds((s) => ({ ...s, [k]: !s[k] }))}>
                  {label} {kinds[k] ? <X size={11} /> : <Plus size={11} />}
                </button>
              ))}
            </div>
          </div>

          {q.trim() ? (
            <ul className="cd-results">
              {results.length === 0 && <li className="cd-muted">Aucun résultat pour « {q} »</li>}
              {results.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => goTo(r.tab, `open:${r.id}`)}>
                    <strong>{r.title}</strong>
                    <small>{r.sub}</small>
                    <ArrowUpRight size={14} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="cd-act-grid">
              <div className="cd-sub">
                <div className="cd-money cd-money-xl">
                  {m.unit === "€" && <em>€</em>}{" "}
                  {m.unit === "€" ? (
                    <span className="cd-money-val" data-money>
                      {money(m.value)}
                    </span>
                  ) : (
                    m.value
                  )}
                  <small>{m.unit === "€" ? "EUR" : "heures"}</small>
                </div>
                <small className="cd-muted">{m.label}</small>
                <div className="cd-bars" aria-hidden>
                  {bars.map((b, i) => (
                    <i key={i} className={cx(i % 3 === 0 && "is-accent")} style={{ height: `${Math.max(14, (b / barsMax) * 100)}%` }} />
                  ))}
                </div>
                <div className="cd-carousel-dots">
                  {metrics.map((_, i) => (
                    <button key={i} type="button" className={cx(i === metric && "is-active")} onClick={() => setMetric(i)} aria-label={metrics[i].label} />
                  ))}
                </div>
              </div>

              <div className="cd-sub">
                <div className="cd-row-between">
                  <strong className="cd-sub-title">Étapes d'atelier</strong>
                  <button type="button" className="cd-icon-btn cd-icon-btn-xs" onClick={() => goTo("orders")} aria-label="Toutes les commandes">
                    <MoreVertical size={13} />
                  </button>
                </div>
                <ul className="cd-steps">
                  {(["BRODERIE", "COUPE", "FINITIONS"] as Step[]).map((s) => {
                    const count = data.orders.filter((o) => o.step === s && o.status !== "LIVREE").length;
                    return (
                      <li key={s}>
                        <button type="button" className={cx(stepPick === s && "is-active")} onClick={() => setStepPick(s)}>
                          <i>{count}</i>
                          {STEP_LABEL[s]}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <small className="cd-muted cd-steps-foot">
                  {data.orders
                    .filter((o) => o.step === stepPick && o.status !== "LIVREE")
                    .map((o) => o.client.split(" ")[0])
                    .join(", ") || "Aucune pièce à cette étape"}
                </small>
              </div>

              <div className="cd-sub cd-sub-center">
                <svg className="cd-sunburst" viewBox="0 0 60 60" aria-hidden>
                  {Array.from({ length: 16 }, (_, i) => (
                    <line key={i} x1="30" y1="30" x2={30 + 26 * Math.cos((i * Math.PI) / 8)} y2={30 + 26 * Math.sin((i * Math.PI) / 8)} />
                  ))}
                  <circle cx="30" cy="30" r="10" />
                </svg>
                <strong className="cd-sub-title">Cache Redis</strong>
                <small className="cd-muted">{cacheInfo ?? "Accélérez les lectures en resynchronisant le cache depuis PostgreSQL."}</small>
                <button type="button" className="cd-btn cd-btn-accent cd-btn-sm cd-btn-block" onClick={syncCache} disabled={syncing}>
                  {syncing ? "Synchronisation…" : "Synchroniser"}
                </button>
              </div>
            </div>
          )}
        </article>

        {/* Satisfaction clientes */}
        <article className="cd-card cd-a-review" data-anim>
          <div className="cd-row-between">
            <div className="cd-carousel-dots cd-carousel-dots-left">
              {QUESTIONS.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className={cx(i === qIdx && "is-active")}
                  onClick={() => {
                    setQIdx(i);
                    setVoted(null);
                  }}
                  aria-label={`Question ${i + 1}`}
                />
              ))}
            </div>
            <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => setVoted(null)} aria-label="Réinitialiser">
              <X size={14} />
            </button>
          </div>
          <small className="cd-muted">Note d'expérience · moyenne {avg}/5</small>
          <h3 className="cd-h3 cd-review-q">{QUESTIONS[qIdx]}</h3>
          <div className="cd-faces">
            {[
              "M7 15 Q12 8 17 15",
              "M7 13 Q12 9.5 17 13",
              "M7 12 L17 12",
              "M7 11 Q12 14.5 17 11",
              "M7 9 Q12 17 17 9",
            ].map((d, i) => (
              <button key={i} type="button" className={cx(voted === i && "is-active")} onClick={() => vote(i)} aria-label={`Note ${i + 1} sur 5`}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d={d} />
                </svg>
              </button>
            ))}
          </div>
        </article>
      </section>
    </>
  );
}
