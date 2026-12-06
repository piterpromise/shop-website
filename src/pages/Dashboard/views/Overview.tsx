import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Expand,
  Gem,
  Lock,
  LockOpen,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Scissors,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { getOrSetCache, CACHE_KEYS, TTL } from "@/lib/cache/cache-service";
import { cache } from "@/lib/cache/redis";
import { PillSelect, Segment, cx } from "../ui";
import { getCatalogCategories } from "@/data/catalog";
import { CATEGORY_LABEL, STEP_LABEL, STEPS, daysUntil, euro, fmtDay, isoDay, useDash, type Category, type Step, type TabId } from "../store";
import { searchDashboardInstant } from "../data/searchIndex";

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
    notify(`Acompte de ${euro(amount)} XAF encaissé — ${order.ref}`);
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

  /* ---------------- Prochaine livraison ---------------- */
  const next = [...activeOrders].filter((o) => daysUntil(o.dueDate) >= 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const nextDays = next ? daysUntil(next.dueDate) : 0;
  const stepIdx = next ? STEPS.indexOf(next.step) : 0;
  const deliveryPct = next ? Math.round(((stepIdx + 1) / STEPS.length) * 100) : 0;
  const STEP_SHORT: Record<Step, string> = {
    ESQUISSE: "ESQ",
    TOILE: "TOI",
    COUPE: "COU",
    BRODERIE: "BRO",
    FINITIONS: "FIN",
  };

  /* ---------------- Carte Multi-Graphiques (4 stats BD + Toggle animé GSAP) ---------------- */
  type StockChartTab = "creations" | "orders" | "fittings" | "vip";
  const [stockTab, setStockTab] = useState<StockChartTab>("creations");
  const stockStageRef = useRef<HTMLDivElement>(null);
  const stockToggleRef = useRef<HTMLDivElement>(null);
  const stockToggleIndRef = useRef<HTMLSpanElement>(null);
  const stockTabBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const availableCreations = data.creations.filter((c) => c.available).length;
  const featuredCreations = data.creations.filter((c) => c.featured).length;
  const catalogValue = data.creations.reduce((s, c) => s + (Number(c.price) || 0), 0);
  const avgCreationHours = data.creations.length
    ? Math.round(data.creations.reduce((s, c) => s + (Number(c.hours) || 0), 0) / data.creations.length)
    : 0;
  const [hoveredBridalIdx, setHoveredBridalIdx] = useState<number | null>(null);
  const [hoveredOrderCol, setHoveredOrderCol] = useState<number | null>(null);

  const bridalChart = useMemo(() => {
    const W = 520;
    const H = 92;
    const padX = 24;
    const padTop = 16;
    const padBot = 14;

    const rawSeries =
      data.creations.length > 0
        ? data.creations.slice(0, 6).reverse().map((c, idx) => ({
            label: c.title.split(" ")[0].slice(0, 8) || `#${idx + 1}`,
            val: Number(c.price) || 0,
          }))
        : ["Oct", "Nov", "Déc", "Jan", "Fév", "Mar"].map((label) => ({ label, val: 0 }));

    const series =
      rawSeries.length === 1
        ? [{ label: "Base", val: 0 }, rawSeries[0]]
        : rawSeries;

    const maxV = Math.max(...series.map((s) => s.val), 0);
    const minV = Math.min(...series.map((s) => s.val), 0);
    const pts = series.map((item, i) => {
      const x = padX + (i / Math.max(1, series.length - 1)) * (W - padX * 2);
      const ratio = maxV > 0 ? (item.val - minV * 0.7) / Math.max(1, maxV - minV * 0.7) : 0;
      const y = maxV > 0 ? H - padBot - ratio * (H - padTop - padBot) : H - padBot;
      return {
        x,
        y,
        xPct: (x / W) * 100,
        yPct: (y / H) * 100,
        val: item.val,
        label: item.label,
      };
    });

    let lineD = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      lineD += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    const last = pts[pts.length - 1];
    const areaD = `${lineD} L ${last.x.toFixed(1)} ${H} L ${pts[0].x.toFixed(1)} ${H} Z`;
    return { pts, lineD, areaD, W, H };
  }, [data.creations]);
  const activeBridalPt = bridalChart.pts[Math.min(hoveredBridalIdx ?? bridalChart.pts.length - 1, bridalChart.pts.length - 1)];

  // Données Graphique 2 : Commandes par étape d'atelier
  const ordersByStep = useMemo(() => {
    const rows = STEPS.map((st) => {
      const items = data.orders.filter((o) => o.step === st);
      return {
        step: st,
        short: STEP_SHORT[st],
        label: STEP_LABEL[st],
        count: items.length,
        total: items.reduce((s, o) => s + (Number(o.total) || 0), 0),
      };
    });
    const maxCount = Math.max(1, ...rows.map((r) => r.count));
    return { rows, maxCount };
  }, [data.orders]);

  // Données Graphique 3 : Répartition des Essayages par statut
  const fittingsStats = useMemo(() => {
    const confirmed = data.fittings.filter((f) => f.status === "CONFIRME").length;
    const pending = data.fittings.filter((f) => f.status === "EN_ATTENTE").length;
    const cancelled = data.fittings.filter((f) => f.status === "ANNULE").length;
    const total = data.fittings.length;
    return {
      total,
      rows: [
        { key: "CONFIRME", label: "Confirmés", count: confirmed, pct: total ? Math.round((confirmed / total) * 100) : 0, tone: "ok" },
        { key: "EN_ATTENTE", label: "En attente", count: pending, pct: total ? Math.round((pending / total) * 100) : 0, tone: "accent" },
        { key: "ANNULE", label: "Annulés", count: cancelled, pct: total ? Math.round((cancelled / total) * 100) : 0, tone: "muted" },
      ],
    };
  }, [data.fittings]);

  // Données Graphique 4 : Conciergerie VIP & Avis clientes
  const vipStats = useMemo(() => {
    const totalMsg = data.messages.length;
    const repliedMsg = data.messages.filter((m) => m.replied).length;
    const readMsg = data.messages.filter((m) => m.read).length;
    const publishedRev = data.reviews.filter((r) => r.published).length;
    const avgRate = data.reviews.length
      ? Number((data.reviews.reduce((s, r) => s + r.rating, 0) / data.reviews.length).toFixed(1))
      : 0;
    const replyRate = totalMsg > 0 ? Math.round((repliedMsg / totalMsg) * 100) : 0;
    const cols = [
      { label: "VIP Reçus", val: totalMsg, tone: "accent" },
      { label: "Non lus", val: unreadMessages, tone: "warn" },
      { label: "Répondus", val: repliedMsg, tone: "ok" },
      { label: "Avis pub.", val: publishedRev, tone: "accent" },
    ];
    const maxVal = Math.max(1, ...cols.map((c) => c.val));
    return { totalMsg, repliedMsg, readMsg, publishedRev, avgRate, replyRate, cols, maxVal };
  }, [data.messages, data.reviews, unreadMessages]);

  // Animation GSAP du toggle glissant & de la transition entre les 4 graphiques
  useLayoutEffect(() => {
    const ind = stockToggleIndRef.current;
    const btn = stockTabBtnRefs.current[stockTab];
    if (ind && btn) {
      gsap.to(ind, {
        x: btn.offsetLeft,
        width: btn.offsetWidth,
        opacity: 1,
        duration: 0.34,
        ease: "power3.out",
        overwrite: "auto",
      });
    }

    const stage = stockStageRef.current;
    if (!stage) return;

    const tl = gsap.timeline();
    const fadeTargets = stage.querySelectorAll<HTMLElement>("[data-stock-anim]");
    if (fadeTargets.length > 0) {
      gsap.killTweensOf(fadeTargets);
      tl.fromTo(
        fadeTargets,
        { opacity: 0, y: 10, filter: "blur(4px)" },
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration: 0.38,
          stagger: 0.04,
          ease: "power3.out",
          clearProps: "transform,opacity,filter",
        },
        0
      );
    }

    if (stockTab === "creations") {
      const line = stage.querySelector<SVGPathElement>(".cd-spline-line");
      if (line) {
        try {
          const len = line.getTotalLength();
          tl.fromTo(
            line,
            { strokeDasharray: len, strokeDashoffset: len },
            { strokeDashoffset: 0, duration: 0.62, ease: "power3.out", clearProps: "strokeDasharray,strokeDashoffset" },
            0.04
          );
        } catch {
          /* ignore */
        }
      }
      const pins = stage.querySelectorAll<HTMLElement>(".cd-spline-pin");
      if (pins.length > 0) {
        tl.fromTo(
          pins,
          { scale: 0, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.34, stagger: 0.045, ease: "back.out(1.7)", clearProps: "transform,opacity" },
          0.16
        );
      }
    } else if (stockTab === "orders") {
      const bars = stage.querySelectorAll<HTMLElement>(".cd-stock-vbar-fill");
      if (bars.length > 0) {
        tl.fromTo(
          bars,
          { scaleY: 0, transformOrigin: "bottom center" },
          { scaleY: 1, duration: 0.5, stagger: 0.055, ease: "expo.out", clearProps: "transform" },
          0.08
        );
      }
    } else if (stockTab === "fittings") {
      const hbars = stage.querySelectorAll<HTMLElement>(".cd-stock-hbar-fill");
      if (hbars.length > 0) {
        tl.fromTo(
          hbars,
          { scaleX: 0, transformOrigin: "left center" },
          { scaleX: 1, duration: 0.52, stagger: 0.065, ease: "expo.out", clearProps: "transform" },
          0.08
        );
      }
    } else if (stockTab === "vip") {
      const cols = stage.querySelectorAll<HTMLElement>(".cd-stock-vip-fill");
      if (cols.length > 0) {
        tl.fromTo(
          cols,
          { scaleY: 0, transformOrigin: "bottom center" },
          { scaleY: 1, duration: 0.48, stagger: 0.055, ease: "expo.out", clearProps: "transform" },
          0.08
        );
      }
    }

    return () => {
      tl.kill();
    };
  }, [stockTab, data.creations.length, data.orders.length, data.fittings.length, data.messages.length]);

  /* ---------------- Revenus & Valeur par ligne (Donut segmenté interactif + Barres BD) ---------------- */
  const [year, setYear] = useState<"2026" | "2025">("2026");
  const [hoveredCat, setHoveredCat] = useState<Category | null>(null);
  const profIndicatorRef = useRef<HTMLSpanElement>(null);
  const prevYearRef = useRef(year);

  const catLabelMap = useMemo(() => {
    const map: Record<string, string> = { ...CATEGORY_LABEL };
    for (const c of getCatalogCategories()) {
      map[c.key] = c.label;
    }
    return map;
  }, [data.creations]);

  const byCat = useMemo(() => {
    const factor = year === "2026" ? 1 : 0.78;
    const base: Record<string, number> = { MARIEE: 0, GALA: 0, COCKTAIL: 0, CORTEGE: 0 };
    const counts: Record<string, number> = { MARIEE: 0, GALA: 0, COCKTAIL: 0, CORTEGE: 0 };
    data.orders.forEach((o) => {
      const c = data.creations.find((cr) => o.creation.startsWith(cr.title.split(" ×")[0]));
      const cat: Category = c?.category ?? (/cortège/i.test(o.creation) ? "CORTEGE" : "MARIEE");
      base[cat] = (base[cat] ?? 0) + (Number(o.total) || 0);
      counts[cat] = (counts[cat] ?? 0) + 1;
    });
    data.creations.forEach((c) => {
      const cat = c.category || "MARIEE";
      base[cat] = (base[cat] ?? 0) + (Number(c.price) || 0);
      counts[cat] = (counts[cat] ?? 0) + 1;
    });
    const list = Object.keys(base)
      .map((k) => ({
        k,
        label: catLabelMap[k] ?? k,
        v: Math.round((Number(base[k]) || 0) * factor),
        count: counts[k] ?? 0,
      }))
      .sort((a, b) => b.v - a.v);
    const totalRaw = list.reduce((s, item) => s + item.v, 0);
    const R = 52;
    const C = 2 * Math.PI * R;
    const gap = 7;
    let offset = 0;
    const segments = list.map((item, idx) => {
      const share = totalRaw > 0 ? item.v / totalRaw : 0;
      const pct = totalRaw > 0 ? Math.round(share * 100) : 0;
      const rawLen = share * C;
      const dashLen = rawLen > 0 ? Math.max(6, rawLen - gap) : 0;
      const dashOffset = -offset;
      offset += rawLen;
      return { ...item, pct, dashLen, dashOffset, idx: idx % 4 };
    });
    return { list: segments, total: totalRaw, R, C };
  }, [data, year, catLabelMap]);

  const activeCatSeg = hoveredCat ? byCat.list.find((s) => s.k === hoveredCat) ?? null : null;

  useLayoutEffect(() => {
    if (prevYearRef.current === year) return;
    prevYearRef.current = year;
    revealSelectionTexts(".cd-a-prof", "[data-prof-anim]");
    const bars = bentoRef.current?.querySelectorAll<HTMLElement>(".cd-prof-bar-fill");
    if (bars && bars.length > 0) {
      gsap.fromTo(
        bars,
        { scaleX: 0, transformOrigin: "left center" },
        { scaleX: 1, duration: 0.52, stagger: 0.05, ease: "expo.out", clearProps: "transform", overwrite: "auto" },
      );
    }
  }, [year]);

  /* ---------------- Gestionnaire d'atelier (Dynamique, Interactif & Synchro BD) ---------------- */
  const [q, setQ] = useState("");
  const [kinds, setKinds] = useState({ orders: true, fittings: true, messages: true, creations: true });
  const [metric, setMetric] = useState(0);
  const prevMetricRef = useRef(0);
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  useLayoutEffect(() => {
    if (prevMetricRef.current === metric) return;
    prevMetricRef.current = metric;
    const bars = bentoRef.current?.querySelectorAll<HTMLElement>(".cd-act-bar-col i");
    if (bars && bars.length > 0) {
      gsap.fromTo(
        bars,
        { scaleY: 0.2, transformOrigin: "bottom center", opacity: 0.45 },
        { scaleY: 1, opacity: 1, duration: 0.44, stagger: 0.022, ease: "expo.out", clearProps: "transform,opacity", overwrite: "auto" },
      );
    }
  }, [metric]);
  const [stepPick, setStepPick] = useState<Step>(() => {
    const firstActive = data.orders.find((o) => o.status !== "LIVREE");
    return firstActive?.step ?? "BRODERIE";
  });
  const [syncing, setSyncing] = useState(false);
  const [cacheInfo, setCacheInfo] = useState<string | null>(null);

  const stepsIndicatorRef = useRef<HTMLSpanElement>(null);
  const liveIndicatorRef = useRef<HTMLSpanElement>(null);
  const resultsIndicatorRef = useRef<HTMLSpanElement>(null);
  const stepsListRef = useRef<HTMLUListElement>(null);

  // Même physique GSAP que le menu déroulant PillSelect — positionnement exact relatif au parent
  const moveDropdownHover = useCallback((ind: HTMLElement | null, target: HTMLElement | null) => {
    if (!ind) return;
    if (!target) {
      gsap.to(ind, { opacity: 0, duration: 0.2, ease: "power2.out", overwrite: "auto" });
      return;
    }
    const host = ind.offsetParent as HTMLElement | null;
    const targetRect = target.getBoundingClientRect();
    const y = host
      ? targetRect.top - host.getBoundingClientRect().top + host.scrollTop
      : target.offsetTop;
    gsap.to(ind, {
      y,
      height: targetRect.height || target.offsetHeight,
      opacity: 1,
      duration: 0.24,
      ease: "power3.out",
      force3D: true,
      overwrite: "auto",
    });
  }, []);

  // Positionne l'indicateur sur l'étape active au repos
  const snapStepIndicator = useCallback(() => {
    const list = stepsListRef.current;
    const ind = stepsIndicatorRef.current;
    if (!list || !ind) return;
    const activeBtn = list.querySelector<HTMLElement>(`[data-step-btn="${stepPick}"]`);
    if (activeBtn) {
      moveDropdownHover(ind, activeBtn);
    }
  }, [stepPick, moveDropdownHover]);

  useLayoutEffect(() => {
    snapStepIndicator();
  }, [snapStepIndicator, q]);

  const results = useMemo(
    () =>
      searchDashboardInstant(data, q, {
        kinds: { ...kinds, reviews: false },
        limit: 8,
        formatEuro: (n) => (shownPrivate ? "•••" : euro(n)),
        formatDate: fmtDay,
      }),
    [q, kinds, data, shownPrivate]
  );

  // Analytique 100% connectée aux vrais enregistrements de la BD
  const metrics = useMemo(() => {
    const avgBasket = Math.round(data.orders.reduce((s, o) => s + o.total, 0) / Math.max(1, data.orders.length));
    const avgHours = Math.round(data.creations.reduce((s, c) => s + c.hours, 0) / Math.max(1, data.creations.length));
    const avgDeposit = Math.round(data.orders.reduce((s, o) => s + o.deposit, 0) / Math.max(1, data.orders.length));
    const publishedReviews = data.reviews.filter((rv) => rv.published);
    const avgRating = publishedReviews.length
      ? Number((publishedReviews.reduce((s, rv) => s + rv.rating, 0) / publishedReviews.length).toFixed(1))
      : 5;

    return [
      {
        key: "basket",
        label: "Panier moyen par commande",
        shortLabel: "Panier",
        unit: "XAF" as const,
        value: avgBasket,
        sub: `${data.orders.length} commande${data.orders.length > 1 ? "s" : ""} enregistrée${data.orders.length > 1 ? "s" : ""}`,
        items: data.orders.slice(0, 10).map((o) => ({
          id: o.id,
          tab: "orders" as TabId,
          val: o.total,
          title: `${o.ref} · ${o.client.split(" ")[0]}`,
          detail: shownPrivate ? "•••" : `${euro(o.total)} XAF`,
          accent: o.status !== "LIVREE",
        })),
      },
      {
        key: "deposit",
        label: "Acompte moyen versé",
        shortLabel: "Acompte",
        unit: "XAF" as const,
        value: avgDeposit,
        sub: `${collectionRate}% du total déjà encaissé`,
        items: data.orders.slice(0, 10).map((o) => ({
          id: o.id,
          tab: "orders" as TabId,
          val: o.deposit,
          title: `${o.ref} · ${o.client.split(" ")[0]}`,
          detail: shownPrivate ? "•••" : `${euro(o.deposit)} / ${euro(o.total)} XAF`,
          accent: o.deposit >= o.total * 0.5,
        })),
      },
      {
        key: "hours",
        label: "Temps moyen de façonnage",
        shortLabel: "Heures",
        unit: "h" as const,
        value: avgHours,
        sub: `${data.creations.length} silhouette${data.creations.length > 1 ? "s" : ""} au catalogue`,
        items: data.creations.slice(0, 10).map((c) => ({
          id: c.id,
          tab: "creations" as TabId,
          val: c.hours,
          title: c.title,
          detail: `${c.hours}h · ${c.fabric.split(",")[0]}`,
          accent: c.featured,
        })),
      },
      {
        key: "reviews",
        label: "Note clientes",
        unit: "/5" as const,
        value: avgRating,
        sub: `${publishedReviews.length} avis publiés`,
        items: data.reviews.slice(0, 10).map((rv) => ({
          id: rv.id,
          tab: "reviews" as TabId,
          val: rv.rating,
          title: rv.client,
          detail: `${rv.rating}/5 · ${rv.model}`,
          accent: rv.rating >= 5,
        })),
      },
    ];
  }, [data, collectionRate, shownPrivate]);

  const m = metrics[metric] ?? metrics[0];
  const barsMax = Math.max(...m.items.map((it) => it.val), 1);
  const activeBarItem = hoveredBarIdx !== null ? m.items[hoveredBarIdx] : m.items[0];

  const ordersAtStep = useMemo(
    () => data.orders.filter((o) => o.step === stepPick && o.status !== "LIVREE"),
    [data.orders, stepPick]
  );

  // Mutation réelle BD : faire avancer une commande d'une étape d'atelier
  const advanceOrderStep = (targetOrderId: string) => {
    const target = data.orders.find((o) => o.id === targetOrderId);
    if (!target) return;
    const idx = STEPS.indexOf(target.step);
    if (idx < STEPS.length - 1) {
      const nextStep = STEPS[idx + 1];
      update("orders", (list) =>
        list.map((o) => (o.id === target.id ? { ...o, step: nextStep } : o))
      );
      setStepPick(nextStep);
      notify(`${target.ref} (${target.client.split(" ")[0]}) avancée vers « ${STEP_LABEL[nextStep]} »`);
    } else {
      update("orders", (list) =>
        list.map((o) => (o.id === target.id ? { ...o, status: "PRETE" } : o))
      );
      notify(`${target.ref} marquée Prête pour livraison`);
    }
  };

  // File d'actions prioritaires en temps réel synchronisée avec les filtres actifs
  const liveActions = useMemo(() => {
    type LiveAction = {
      id: string;
      kind: "orders" | "fittings" | "messages";
      badge: string;
      title: string;
      sub: string;
      actionLabel: string;
      onAction: () => void;
      onOpen: () => void;
    };
    const items: LiveAction[] = [];

    if (kinds.fittings) {
      data.fittings
        .filter((f) => f.status === "EN_ATTENTE")
        .slice(0, 2)
        .forEach((f) => {
          items.push({
            id: `fit-${f.id}`,
            kind: "fittings",
            badge: "Essayage",
            title: f.client,
            sub: `${f.type} · ${fmtDay(f.date)} ${f.time}`,
            actionLabel: "Confirmer",
            onAction: () => {
              update("fittings", (list) =>
                list.map((x) => (x.id === f.id ? { ...x, status: "CONFIRME" } : x))
              );
              notify(`Essayage de ${f.client} confirmé en base`);
            },
            onOpen: () => goTo("fittings", `open:${f.id}`),
          });
        });
    }

    if (kinds.messages) {
      data.messages
        .filter((msg) => !msg.read)
        .slice(0, 2)
        .forEach((msg) => {
          items.push({
            id: `msg-${msg.id}`,
            kind: "messages",
            badge: "VIP",
            title: msg.name,
            sub: msg.subject,
            actionLabel: "Marquer lu",
            onAction: () => {
              update("messages", (list) =>
                list.map((x) => (x.id === msg.id ? { ...x, read: true } : x))
              );
              notify(`Message de ${msg.name} marqué comme lu`);
            },
            onOpen: () => goTo("concierge", `open:${msg.id}`),
          });
        });
    }

    if (kinds.orders) {
      data.orders
        .filter((o) => o.status !== "LIVREE")
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 3)
        .forEach((o) => {
          const dLeft = daysUntil(o.dueDate);
          items.push({
            id: `ord-${o.id}`,
            kind: "orders",
            badge: dLeft <= 7 ? `J-${Math.max(0, dLeft)}` : STEP_LABEL[o.step],
            title: `${o.ref} · ${o.client.split(" ")[0]}`,
            sub: o.creation,
            actionLabel: "Avancer",
            onAction: () => advanceOrderStep(o.id),
            onOpen: () => goTo("orders", `open:${o.id}`),
          });
        });
    }

    return items.slice(0, 4);
  }, [data, kinds, update, notify, goTo]);

  const syncCache = async () => {
    setSyncing(true);
    await cache.delPattern("couture:*");
    const res = await getOrSetCache(CACHE_KEYS.STATS_KPIS, async () => ({ revenue, deposits, at: Date.now() }), TTL.KPIS);
    const hit = await getOrSetCache(CACHE_KEYS.STATS_KPIS, async () => ({ revenue, deposits, at: Date.now() }), TTL.KPIS);
    setCacheInfo(`PG ${res.latencyMs}ms → Redis ${hit.latencyMs}ms`);
    setSyncing(false);
    notify("Cache Redis resynchronisé depuis PostgreSQL");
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
            onClick={() => goTo("creations")}
            title="Voir les créations du catalogue"
          >
            <Gem size={15} />
            <span><strong>{data.creations.length}</strong> créations</span>
          </button>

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
                    <span className="cd-money-val" data-money>
                      {money(order.total - order.deposit)}
                    </span>{" "}
                    <em>XAF</em>
                  </div>
                </div>
                <div className="cd-card-actions">
                  <button type="button" className="cd-btn cd-card-cta cd-btn-sm" onClick={collect}>
                    {orderMode === "cash" ? "+ 330 000 XAF" : "Envoyer"}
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
                <span className="cd-money-val" data-money>
                  {money(revenue)}
                </span>{" "}
                <em>XAF</em>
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
                <span className="cd-money-val" data-money>
                  {money(deposits)}
                </span>{" "}
                <em>XAF</em>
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

        {/* Prochaine livraison (Compte à rebours + jalons d'atelier clairs) */}
        <article
          className={cx("cd-card cd-a-days", next && nextDays <= 5 && "is-urgent")}
          data-anim
          onClick={() => next && goTo("orders", `open:${next.id}`)}
          role={next ? "button" : undefined}
          tabIndex={next ? 0 : undefined}
          onKeyDown={(e) => {
            if (next && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              goTo("orders", `open:${next.id}`);
            }
          }}
        >
          <div className="cd-row-between cd-dlv-head">
            <span className="cd-dlv-eyebrow">
              <Clock3 size={12} />
              <span>Prochaine livraison</span>
            </span>
            {next && (
              <span className={cx("cd-dlv-badge", nextDays <= 5 && "is-urgent")}>
                {nextDays === 0 ? "Aujourd'hui" : `J-${nextDays}`}
              </span>
            )}
          </div>

          <div className="cd-dlv-hero">
            <div className="cd-dlv-count-row">
              <h3 className="cd-big">{next ? `${nextDays} jour${nextDays > 1 ? "s" : ""}` : "—"}</h3>
              {next && <span className="cd-dlv-date">{fmtDay(next.dueDate)}</span>}
            </div>
            <p className="cd-dlv-client">
              {next ? (
                <>
                  <strong>{next.client.split(" ")[0]}</strong>
                  <span>· {next.creation}</span>
                </>
              ) : (
                <span>Aucune livraison en attente</span>
              )}
            </p>
          </div>

          <div className="cd-dlv-tracker" aria-label={`Avancement confection ${deliveryPct}%`}>
            <div className="cd-dlv-track-meta">
              <span>{next ? STEP_LABEL[next.step] : "En attente"}</span>
              <strong>{deliveryPct}%</strong>
            </div>
            <div className="cd-dlv-bar" aria-hidden="true">
              <i className="cd-dlv-fill" style={{ width: `${deliveryPct}%` }} />
            </div>
            <div className="cd-dlv-milestones">
              {STEPS.map((st, idx) => {
                const done = next ? idx < stepIdx : false;
                const current = next ? idx === stepIdx : false;
                return (
                  <span key={st} className={cx("cd-dlv-step", done && "is-done", current && "is-current")} title={STEP_LABEL[st]}>
                    <i aria-hidden="true" />
                    <em>{STEP_SHORT[st]}</em>
                  </span>
                );
              })}
            </div>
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

        {/* Carte Multi-Statistiques Interactive (4 graphiques commutables animés par GSAP) */}
        <article ref={stockStageRef} className="cd-card cd-a-stock" data-anim>
          <div className="cd-row-between cd-stock-topbar">
            <div className="cd-stock-toggle" ref={stockToggleRef} role="tablist" aria-label="Changer de graphique statistique">
              <span ref={stockToggleIndRef} className="cd-stock-toggle-ind" aria-hidden="true" />
              {(
                [
                  ["creations", "Créations"],
                  ["orders", "Commandes"],
                  ["fittings", "Essayages"],
                  ["vip", "VIP & Avis"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  ref={(el) => { stockTabBtnRefs.current[key] = el; }}
                  type="button"
                  role="tab"
                  aria-selected={stockTab === key}
                  className={cx("cd-stock-toggle-btn", stockTab === key && "is-active")}
                  onClick={() => setStockTab(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="cd-money cd-money-lg" data-stock-anim>
              {stockTab === "creations" && (
                <>
                  <span className="cd-money-val" data-money>{money(catalogValue)}</span>{" "}
                  <em>XAF</em>
                </>
              )}
              {stockTab === "orders" && (
                <>
                  <span className="cd-money-val" data-money>{money(revenue)}</span>{" "}
                  <em>XAF</em>
                </>
              )}
              {stockTab === "fittings" && (
                <>
                  <span>{fittingsStats.total}</span>
                  <small className="cd-stock-unit">RDV</small>
                </>
              )}
              {stockTab === "vip" && (
                <>
                  <span>{vipStats.avgRate > 0 ? `${vipStats.avgRate}/5` : `${vipStats.totalMsg}`}</span>
                  <small className="cd-stock-unit">{vipStats.avgRate > 0 ? "NOTE" : "MSG"}</small>
                </>
              )}
            </div>
          </div>

          {/* GRAPHIQUE 1 : Courbe Bézier Créations (points parfaitement circulaires 1:1) */}
          {stockTab === "creations" && (
            <div className="cd-spline-wrap" onMouseLeave={() => setHoveredBridalIdx(null)} data-stock-anim>
              <div className="cd-spline-canvas">
                <svg
                  className="cd-spline"
                  viewBox={`0 0 ${bridalChart.W} ${bridalChart.H}`}
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Valeur des créations en catalogue"
                >
                  <defs>
                    <linearGradient id="cdBridalAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--cd-accent)" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="var(--cd-accent)" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>
                  <line x1="0" y1="24" x2={bridalChart.W} y2="24" className="cd-spline-grid" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="58" x2={bridalChart.W} y2="58" className="cd-spline-grid" vectorEffect="non-scaling-stroke" />
                  <path d={bridalChart.areaD} className="cd-spline-area" fill="url(#cdBridalAreaGrad)" />
                  <path d={bridalChart.lineD} className="cd-spline-line" vectorEffect="non-scaling-stroke" />
                </svg>

                {/* Repère vertical + points HTML parfaitement ronds (jamais étirés) */}
                {activeBridalPt && (
                  <span
                    className="cd-spline-vguide"
                    style={{ left: `${activeBridalPt.xPct}%`, top: `${activeBridalPt.yPct}%` }}
                    aria-hidden="true"
                  />
                )}
                {bridalChart.pts.map((pt, i) => {
                  const isLit = (hoveredBridalIdx ?? bridalChart.pts.length - 1) === i;
                  return (
                    <button
                      key={`${pt.label}-${i}`}
                      type="button"
                      className={cx("cd-spline-pin", isLit && "is-lit")}
                      style={{ left: `${pt.xPct}%`, top: `${pt.yPct}%` }}
                      onMouseEnter={() => setHoveredBridalIdx(i)}
                      onFocus={() => setHoveredBridalIdx(i)}
                      aria-label={`${pt.label} — XAF ${money(pt.val)}`}
                      title={`${pt.label} : XAF ${money(pt.val)}`}
                    />
                  );
                })}
              </div>

              <div className="cd-spline-months">
                {bridalChart.pts.map((pt, i) => (
                  <button
                    key={`${pt.label}-${i}`}
                    type="button"
                    className={cx("cd-spline-month", (hoveredBridalIdx ?? bridalChart.pts.length - 1) === i && "is-lit")}
                    onMouseEnter={() => setHoveredBridalIdx(i)}
                    onFocus={() => setHoveredBridalIdx(i)}
                  >
                    {pt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* GRAPHIQUE 2 : Histogramme Capsulaire Commandes par Étape */}
          {stockTab === "orders" && (
            <div className="cd-stock-vbars" onMouseLeave={() => setHoveredOrderCol(null)} data-stock-anim>
              {ordersByStep.rows.map((row, idx) => {
                const pct = row.count > 0 ? Math.max(22, Math.round((row.count / ordersByStep.maxCount) * 100)) : 8;
                const isLit = hoveredOrderCol === idx;
                return (
                  <button
                    key={row.step}
                    type="button"
                    className={cx("cd-stock-vbar-col", isLit && "is-lit")}
                    onMouseEnter={() => setHoveredOrderCol(idx)}
                    onFocus={() => setHoveredOrderCol(idx)}
                    onClick={() => goTo("orders")}
                    title={`${row.label} : ${row.count} dossier(s) · XAF ${money(row.total)}`}
                  >
                    <span className="cd-stock-vbar-num">{row.count}</span>
                    <div className="cd-stock-vbar-track">
                      <i className={cx("cd-stock-vbar-fill", row.count > 0 && "has-val")} style={{ height: `${pct}%` }} />
                    </div>
                    <em className="cd-stock-vbar-lbl">{row.short}</em>
                  </button>
                );
              })}
            </div>
          )}

          {/* GRAPHIQUE 3 : Barres Horizontales Essayages par Statut */}
          {stockTab === "fittings" && (
            <div className="cd-stock-hbars" data-stock-anim>
              {fittingsStats.rows.map((row) => (
                <div key={row.key} className="cd-stock-hbar-row" onClick={() => goTo("fittings")}>
                  <div className="cd-stock-hbar-meta">
                    <span>{row.label}</span>
                    <strong>{row.count} <em>({row.pct}%)</em></strong>
                  </div>
                  <div className="cd-stock-hbar-track">
                    <i className={cx("cd-stock-hbar-fill", `is-${row.tone}`)} style={{ width: `${Math.max(row.count > 0 ? 10 : 0, row.pct)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* GRAPHIQUE 4 : Colonnes Activité VIP & Avis Clientes */}
          {stockTab === "vip" && (
            <div className="cd-stock-vip-grid" data-stock-anim>
              {vipStats.cols.map((col) => {
                const pct = col.val > 0 ? Math.max(22, Math.round((col.val / vipStats.maxVal) * 100)) : 10;
                return (
                  <button
                    key={col.label}
                    type="button"
                    className="cd-stock-vip-col"
                    onClick={() => goTo(col.label.includes("Avis") ? "reviews" : "concierge")}
                  >
                    <strong>{col.val}</strong>
                    <div className="cd-stock-vip-track">
                      <i className={cx("cd-stock-vip-fill", `is-${col.tone}`)} style={{ height: `${pct}%` }} />
                    </div>
                    <span>{col.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="cd-row-between cd-align-end" data-stock-anim>
            {stockTab === "creations" && (
              <>
                <div>
                  <h3 className="cd-h3">Catalogue Créations</h3>
                  <small className="cd-muted">
                    {data.creations.length} pièce{data.creations.length > 1 ? "s" : ""} · {availableCreations} en vitrine · {featuredCreations} coup{featuredCreations > 1 ? "s" : ""} de cœur
                  </small>
                </div>
                <button type="button" className="cd-trend" onClick={() => goTo("creations")} style={{ border: "none", cursor: "pointer" }}>
                  {activeBridalPt ? `${activeBridalPt.label} · XAF ${money(activeBridalPt.val)}` : avgCreationHours > 0 ? `~${avgCreationHours}h` : "Ajouter +"}
                </button>
              </>
            )}
            {stockTab === "orders" && (
              <>
                <div>
                  <h3 className="cd-h3">Pipeline Commandes</h3>
                  <small className="cd-muted">
                    {activeOrders.length} en cours · {collectionRate}% encaissé
                  </small>
                </div>
                <button type="button" className="cd-trend" onClick={() => goTo("orders")} style={{ border: "none", cursor: "pointer" }}>
                  {hoveredOrderCol !== null ? `${ordersByStep.rows[hoveredOrderCol].label} · ${ordersByStep.rows[hoveredOrderCol].count}` : "Voir commandes"}
                </button>
              </>
            )}
            {stockTab === "fittings" && (
              <>
                <div>
                  <h3 className="cd-h3">Agenda Essayages</h3>
                  <small className="cd-muted">
                    {todayFittings} aujourd&apos;hui · {fittingsStats.total} au total
                  </small>
                </div>
                <button type="button" className="cd-trend" onClick={() => goTo("fittings")} style={{ border: "none", cursor: "pointer" }}>
                  Ouvrir agenda
                </button>
              </>
            )}
            {stockTab === "vip" && (
              <>
                <div>
                  <h3 className="cd-h3">Conciergerie &amp; Avis</h3>
                  <small className="cd-muted">
                    {vipStats.replyRate}% répondus · {vipStats.publishedRev} avis publiés
                  </small>
                </div>
                <button type="button" className="cd-trend" onClick={() => goTo("concierge")} style={{ border: "none", cursor: "pointer" }}>
                  {unreadMessages > 0 ? `${unreadMessages} non lu${unreadMessages > 1 ? "s" : ""}` : "Tout lu"}
                </button>
              </>
            )}
          </div>
        </article>

        {/* Revenus par ligne — Visuel clair à barre proportionnelle empilée + ventilation XAF */}
        <article className="cd-card cd-a-prof" data-anim>
          <div className="cd-row-between">
            <div>
              <h3 className="cd-h3">Revenus par ligne</h3>
              <small className="cd-muted">Répartition annuelle · {byCat.list.length} collections</small>
            </div>
            <PillSelect value={year} onChange={setYear} options={[{ value: "2026", label: "2026" }, { value: "2025", label: "2025" }]} />
          </div>

          {(() => {
            const topSeg = byCat.list.find((s) => s.v > 0) ?? byCat.list[0];
            const focusSeg = activeCatSeg ?? topSeg;
            return (
              <div className="cd-prof-summary-box" onMouseLeave={() => setHoveredCat(null)}>
                <div className="cd-prof-summary-top">
                  <div>
                    <span className="cd-prof-summary-kicker">
                      {activeCatSeg ? `Ligne sélectionnée · ${activeCatSeg.label}` : `Chiffre d'affaires total ${year}`}
                    </span>
                    <div className="cd-prof-summary-total" data-prof-anim>
                      <span className="cd-money-val" data-money>
                        {shownPrivate ? "•••" : euro(activeCatSeg ? activeCatSeg.v : byCat.total)}
                      </span>
                      <em>XAF</em>
                    </div>
                  </div>
                  {focusSeg && (
                    <span className="cd-prof-leader-pill">
                      {activeCatSeg ? `${activeCatSeg.pct}% du CA` : `Phare : ${focusSeg.label} (${focusSeg.pct}%)`}
                    </span>
                  )}
                </div>

                {/* Barre proportionnelle multi-segments interactive */}
                <div className="cd-prof-stacked-bar" role="img" aria-label="Répartition proportionnelle des revenus par ligne">
                  {byCat.total > 0 ? (
                    byCat.list
                      .filter((seg) => seg.v > 0)
                      .map((seg) => {
                        const isLit = hoveredCat === seg.k;
                        const isDim = hoveredCat !== null && !isLit;
                        return (
                          <button
                            key={seg.k}
                            type="button"
                            className={cx("cd-prof-stack-seg", `is-tone-${seg.idx}`, isLit && "is-lit", isDim && "is-dim")}
                            style={{ width: `${Math.max(6, seg.pct)}%` }}
                            onMouseEnter={() => setHoveredCat(seg.k)}
                            onClick={() => goTo("creations")}
                            title={`${seg.label} : ${euro(seg.v)} XAF (${seg.pct}%)`}
                            aria-label={`${seg.label} : ${seg.pct}%`}
                          />
                        );
                      })
                  ) : (
                    <span className="cd-prof-stack-empty" />
                  )}
                </div>
              </div>
            );
          })()}

          <ul
            className="cd-prof-list cd-dd-list"
            onMouseLeave={() => {
              setHoveredCat(null);
              moveDropdownHover(profIndicatorRef.current, null);
            }}
          >
            <span ref={profIndicatorRef} className="cd-pillselect-indicator" aria-hidden="true" />
            {byCat.list.map((seg) => {
              const isLit = hoveredCat === seg.k;
              return (
                <li key={seg.k}>
                  <button
                    type="button"
                    className={cx("cd-dd-row cd-prof-row", isLit && "is-active")}
                    onMouseEnter={(e) => {
                      setHoveredCat(seg.k);
                      moveDropdownHover(profIndicatorRef.current, e.currentTarget);
                    }}
                    onFocus={(e) => {
                      setHoveredCat(seg.k);
                      moveDropdownHover(profIndicatorRef.current, e.currentTarget);
                    }}
                    onClick={() => goTo("creations")}
                  >
                    <div className="cd-prof-row-top">
                      <span className="cd-dd-row-main">
                        <span className={cx("cd-prof-swatch", `is-tone-${seg.idx}`)} aria-hidden="true" />
                        <strong>{seg.label}</strong>
                        <small>{seg.count > 0 ? `${seg.count} pièce${seg.count > 1 ? "s" : ""}` : "Collection"}</small>
                      </span>
                      <span className="cd-prof-row-val" data-prof-anim>
                        <span className="cd-money-val" data-money>
                          {shownPrivate ? "•••" : `${euro(seg.v)} XAF`}
                        </span>
                        <em>{seg.pct}%</em>
                      </span>
                    </div>
                    <div className="cd-prof-bar" aria-hidden="true">
                      <i className={cx("cd-prof-bar-fill", `is-tone-${seg.idx}`)} style={{ width: `${seg.pct > 0 ? Math.max(4, seg.pct) : 0}%` }} />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </article>

        {/* Gestionnaire d'atelier (Étendu pleine largeur, dynamique & synchronisé BD) */}
        <article className="cd-card cd-a-act" data-anim>
          <div className="cd-row-between cd-act-head">
            <div className="cd-act-title-wrap">
              <h3 className="cd-h3">Gestionnaire d&apos;atelier</h3>
              <span className="cd-act-live-pill">
                <i aria-hidden="true" />
                {activeOrders.length} en cours · {data.fittings.filter((f) => f.status !== "ANNULE").length} essayages
              </span>
            </div>
            <div className="cd-inline">
              <button
                type="button"
                className={cx("cd-pill-btn cd-act-sync-pill", syncing && "is-syncing")}
                onClick={syncCache}
                disabled={syncing}
                title="Resynchroniser Redis depuis PostgreSQL"
              >
                <RefreshCw size={13} className={cx(syncing && "cd-spin")} />
                <span>{syncing ? "Sync…" : cacheInfo ?? "Sync BD"}</span>
              </button>
              <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => goTo("orders")} aria-label="Voir toutes les commandes" title="Voir toutes les commandes">
                <Expand size={14} />
              </button>
              <button
                type="button"
                className="cd-pill-btn"
                onClick={() => {
                  setQ("");
                  setKinds({ orders: true, fittings: true, messages: true, creations: true });
                }}
                title="Réinitialiser les filtres"
              >
                <SlidersHorizontal size={13} /> Filtres
              </button>
            </div>
          </div>

          <div className="cd-act-toolbar">
            <div className="cd-field cd-act-search-field">
              <span className="cd-field-icon">
                <Search size={16} />
              </span>
              <div className="input-effect">
                <input
                  className={cx("effect-21", q && "has-content")}
                  value={q}
                  placeholder=""
                  aria-label="Rechercher dans l'activité de l'atelier"
                  onChange={(e) => setQ(e.target.value)}
                />
                <label>Rechercher…</label>
                <span className="focus-border">
                  <i />
                </span>
              </div>
              {q && (
                <button
                  type="button"
                  className="cd-act-search-clear"
                  onClick={() => setQ("")}
                  aria-label="Effacer la recherche"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="cd-tags">
              {(
                [
                  ["orders", "Commandes", data.orders.length],
                  ["fittings", "Essayages", data.fittings.length],
                  ["messages", "Messages", data.messages.length],
                  ["creations", "Créations", data.creations.length],
                ] as const
              ).map(([k, label, count]) => (
                <button
                  key={k}
                  type="button"
                  className={cx("cd-tag cd-dd-hoverable", kinds[k] && "is-on")}
                  onClick={() => setKinds((s) => ({ ...s, [k]: !s[k] }))}
                >
                  <span className="cd-pillselect-dot" aria-hidden="true" />
                  <span>{label}</span>
                  <em>{count}</em>
                  {kinds[k] ? <X size={11} /> : <Plus size={11} />}
                </button>
              ))}
            </div>
          </div>

          {q.trim() ? (
            <ul
              className="cd-results cd-dd-list"
              onMouseLeave={() => moveDropdownHover(resultsIndicatorRef.current, null)}
            >
              <span ref={resultsIndicatorRef} className="cd-pillselect-indicator" aria-hidden="true" />
              {results.length === 0 && <li className="cd-muted cd-results-empty">Aucun résultat en base pour « {q} »</li>}
              {results.map((r) => (
                <li key={`${r.tab}-${r.id}`}>
                  <button
                    type="button"
                    className="cd-dd-row"
                    onMouseEnter={(e) => moveDropdownHover(resultsIndicatorRef.current, e.currentTarget)}
                    onFocus={(e) => moveDropdownHover(resultsIndicatorRef.current, e.currentTarget)}
                    onClick={() => goTo(r.tab, `open:${r.id}`)}
                  >
                    <span className="cd-dd-row-main">
                      <span className="cd-pillselect-dot" aria-hidden="true" />
                      <strong>{r.title}</strong>
                      <small>{r.sub}</small>
                    </span>
                    <span className="cd-dd-row-right">
                      <span className="cd-act-kind-badge">{r.kind}</span>
                      <em>{r.meta}</em>
                      <ArrowUpRight size={14} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="cd-act-grid">
              {/* Colonne 1 : Analytique Live interactive sur les vrais enregistrements BD */}
              <div className="cd-sub cd-act-kpi-panel">
                <div className="cd-kpi-head-clean">
                  <span className="cd-kpi-clean-kicker">{m.label}</span>
                  <div className="cd-kpi-clean-value">
                    {m.unit === "XAF" ? (
                      <span className="cd-money-val" data-money>
                        {money(m.value)}
                      </span>
                    ) : (
                      <span>{m.value}</span>
                    )}
                    <small>{m.unit === "XAF" ? "XAF" : m.unit === "h" ? "heures" : "/ 5"}</small>
                  </div>
                  <p className="cd-kpi-clean-sub">{m.sub}</p>
                </div>

                <div className="cd-act-bars-interactive" onMouseLeave={() => setHoveredBarIdx(null)}>
                  {m.items.map((item, i) => {
                    const pct = Math.max(18, Math.round((item.val / barsMax) * 100));
                    const isActiveBar = hoveredBarIdx === i;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={cx("cd-act-bar-col", item.accent && "is-accent", isActiveBar && "is-hovered")}
                        onMouseEnter={() => setHoveredBarIdx(i)}
                        onFocus={() => setHoveredBarIdx(i)}
                        onClick={() => goTo(item.tab, `open:${item.id}`)}
                        aria-label={`${item.title} — ${item.detail}`}
                        title={`${item.title} (${item.detail})`}
                      >
                        <i style={{ height: `${pct}%` }} />
                      </button>
                    );
                  })}
                </div>

                {activeBarItem && (
                  <div className="cd-act-bar-caption">
                    <span className="cd-pillselect-dot is-lit" aria-hidden="true" />
                    <strong>{activeBarItem.title}</strong>
                    <em>{activeBarItem.detail}</em>
                  </div>
                )}

                <div className="cd-act-metric-tabs">
                  {metrics.map((met, i) => (
                    <button
                      key={met.key}
                      type="button"
                      className={cx("cd-act-metric-tab cd-dd-hoverable", i === metric && "is-active")}
                      onClick={() => {
                        setMetric(i);
                        setHoveredBarIdx(null);
                      }}
                    >
                      {"shortLabel" in met ? met.shortLabel : met.label.split(" ")[0]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Colonne 2 : Pipeline des 5 étapes d'atelier (Hover Dropdown + Avancement BD 1-clic) */}
              <div className="cd-sub cd-act-pipeline-panel">
                <div className="cd-row-between">
                  <strong className="cd-sub-title">Pipeline d&apos;atelier</strong>
                  <button type="button" className="cd-icon-btn cd-icon-btn-xs" onClick={() => goTo("orders")} aria-label="Toutes les commandes">
                    <ArrowUpRight size={13} />
                  </button>
                </div>

                <ul
                  ref={stepsListRef}
                  className="cd-steps cd-dd-list"
                  onMouseLeave={snapStepIndicator}
                >
                  <span ref={stepsIndicatorRef} className="cd-pillselect-indicator" aria-hidden="true" />
                  {STEPS.map((s) => {
                    const count = data.orders.filter((o) => o.step === s && o.status !== "LIVREE").length;
                    const active = stepPick === s;
                    return (
                      <li key={s}>
                        <button
                          type="button"
                          data-step-btn={s}
                          className={cx("cd-dd-row", active && "is-active")}
                          onMouseEnter={(e) => moveDropdownHover(stepsIndicatorRef.current, e.currentTarget)}
                          onFocus={(e) => moveDropdownHover(stepsIndicatorRef.current, e.currentTarget)}
                          onClick={() => setStepPick(s)}
                        >
                          <span className="cd-dd-row-main">
                            <span className="cd-pillselect-dot" aria-hidden="true" />
                            <span>{STEP_LABEL[s]}</span>
                          </span>
                          <span className="cd-dd-row-right">
                            <i>{count}</i>
                            {active && <Check size={12} className="cd-pillselect-check" />}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                <div className="cd-act-step-detail">
                  {ordersAtStep.length > 0 ? (
                    <div className="cd-act-step-card">
                      <div className="cd-act-step-card-info" onClick={() => goTo("orders", `open:${ordersAtStep[0].id}`)}>
                        <strong>{ordersAtStep[0].client.split(" ")[0]}</strong>
                        <small>{ordersAtStep[0].creation}</small>
                      </div>
                      <button
                        type="button"
                        className="cd-act-quick-btn cd-dd-hoverable"
                        onClick={() => advanceOrderStep(ordersAtStep[0].id)}
                        title="Passer à l'étape suivante en base"
                      >
                        <span>Étape +</span>
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  ) : (
                    <small className="cd-muted">Aucune pièce active à « {STEP_LABEL[stepPick]} »</small>
                  )}
                </div>
              </div>

              {/* Colonne 3 : File d'actions prioritaires Live (Synchro BD 1-clic + Hover Dropdown) */}
              <div className="cd-sub cd-act-live-panel">
                <div className="cd-row-between">
                  <strong className="cd-sub-title">Actions prioritaires</strong>
                  <span className="cd-act-db-tag">
                    <Gem size={11} /> Live BD
                  </span>
                </div>

                {liveActions.length > 0 ? (
                  <ul
                    className="cd-act-live-list cd-dd-list"
                    onMouseLeave={() => moveDropdownHover(liveIndicatorRef.current, null)}
                  >
                    <span ref={liveIndicatorRef} className="cd-pillselect-indicator" aria-hidden="true" />
                    {liveActions.map((act) => (
                      <li key={act.id}>
                        <div
                          className="cd-dd-row cd-act-live-row"
                          onMouseEnter={(e) => moveDropdownHover(liveIndicatorRef.current, e.currentTarget)}
                        >
                          <button
                            type="button"
                            className="cd-act-live-open"
                            onFocus={(e) => moveDropdownHover(liveIndicatorRef.current, e.currentTarget.parentElement)}
                            onClick={act.onOpen}
                          >
                            <span className="cd-pillselect-dot" aria-hidden="true" />
                            <span className="cd-act-live-copy">
                              <strong>{act.title}</strong>
                              <small>{act.sub}</small>
                            </span>
                          </button>
                          <button
                            type="button"
                            className="cd-act-quick-btn cd-dd-hoverable"
                            onClick={act.onAction}
                          >
                            <CheckCircle2 size={12} />
                            <span>{act.actionLabel}</span>
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="cd-act-all-clear">
                    <CheckCircle2 size={22} />
                    <strong>Atelier à jour</strong>
                    <small className="cd-muted">Toutes les actions filtrées sont traitées.</small>
                  </div>
                )}
              </div>
            </div>
          )}
        </article>
      </section>
    </>
  );
}
