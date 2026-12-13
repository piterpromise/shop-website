import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import gsap from "gsap";
import {
  ArrowUpRight,
  CalendarHeart,
  Gem,
  Layers,
  LayoutGrid,
  MessageSquareHeart,
  Moon,
  Plus,
  Scissors,
  Search,
  Settings2,
  Sparkles,
  Star,
  Store,
  Sun,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import "./dashboard.css";
import { cx } from "./ui";
import { DashContext, EMPTY_DATA, euro, fmtDay, loadData, saveData, invalidateFor, type DashCtx, type DashData, type TabId, type Toast } from "./store";
import { AUTH_SESSION_EVENT, getAuthUser, roleLabelFr, type AuthUser } from "@/lib/authSession";
import { fetchDashboardFromDb, resetDatabaseTables, syncCollectionToDb } from "./data/repository";
import { searchDashboardInstant } from "./data/searchIndex";
import Overview from "./views/Overview";
import Creations from "./views/Creations";
import Categories from "./views/Categories";
import Fittings from "./views/Fittings";
import Orders from "./views/Orders";
import Concierge from "./views/Concierge";
import Clients from "./views/Clients";
import Reviews from "./views/Reviews";
import Settings from "./views/Settings";
import NotificationCenter from "./NotificationCenter";
import ClientOrderTracker from "./ClientOrderTracker";
import UserProfilePopup from "@/components/UserProfilePopup";

type NavItem = { id: TabId; label: string; icon: LucideIcon; badge?: number };

export default function DashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<DashData>(loadData);
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getAuthUser());
  const [profilePopupOpen, setProfilePopupOpen] = useState(false);
  const dashProfileBtnRef = useRef<HTMLButtonElement>(null);
  const [tab, setTab] = useState<TabId>(() => {
    const seg = window.location.pathname.split("/")[2] as TabId | undefined;
    return seg && ["overview", "creations", "categories", "fittings", "orders", "concierge", "clients", "reviews", "settings"].includes(seg) ? seg : "overview";
  });

  useEffect(() => {
    const onAuth = () => setAuthUser(getAuthUser());
    window.addEventListener(AUTH_SESSION_EVENT, onAuth);
    window.addEventListener("storage", onAuth);
    return () => {
      window.removeEventListener(AUTH_SESSION_EVENT, onAuth);
      window.removeEventListener("storage", onAuth);
    };
  }, []);

  useEffect(() => {
    if (!authUser) {
      navigate("/auth?mode=login&next=/dashboard", { replace: true });
    }
  }, [authUser, navigate]);
  const [intent, setIntent] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [privateMode, setPrivateMode] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() => (localStorage.getItem("soie-couture-dash-theme") as "light" | "dark") || "light");
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");

  const rootRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const quickRef = useRef<HTMLDivElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const lastDbJsonRef = useRef<string>("");

  /* Hydratation initiale + synchro temps réel depuis PostgreSQL (`site`) sans re-render inutile */
  useEffect(() => {
    let active = true;
    const refreshFromDb = () => {
      fetchDashboardFromDb().then((remote) => {
        if (!active || !remote) return;
        const snap = JSON.stringify(remote);
        if (snap === lastDbJsonRef.current) return;
        lastDbJsonRef.current = snap;
        setData(remote);
        saveData(remote);
      });
    };
    refreshFromDb();
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshFromDb();
    };
    const timer = window.setInterval(refreshFromDb, 8000);
    window.addEventListener("focus", refreshFromDb);
    window.addEventListener("online", refreshFromDb);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("storage", refreshFromDb);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshFromDb);
      window.removeEventListener("online", refreshFromDb);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", refreshFromDb);
    };
  }, []);

  /* Persistance locale + thème */
  useEffect(() => saveData(data), [data]);
  useEffect(() => localStorage.setItem("soie-couture-dash-theme", theme), [theme]);

  /* Titre & URL */
  useEffect(() => {
    const path = tab === "overview" ? "/dashboard" : `/dashboard/${tab}`;
    if (window.location.pathname !== path) window.history.replaceState(null, "", path);
    document.title = "Atelier — Maison Incandescence";
  }, [tab]);

  const notify = useCallback((text: string, tone: "ok" | "warn" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const update = useCallback<DashCtx["update"]>((key, fn) => {
    setData((prev) => {
      const nextVal = fn(prev[key]);
      void syncCollectionToDb(key, nextVal);
      return { ...prev, [key]: nextVal };
    });
    invalidateFor(key);
  }, []);

  const goTo = useCallback((next: TabId, nextIntent?: string) => {
    setTab(next);
    setIntent(nextIntent ?? null);
    setMenuOpen(false);
    setQuickOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const ctx: DashCtx = {
    data,
    update,
    goTo,
    intent,
    clearIntent: () => setIntent(null),
    notify,
    privateMode,
    setPrivateMode,
    theme,
    setTheme,
    resetData: () => {
      setData(EMPTY_DATA);
      saveData(EMPTY_DATA);
      void resetDatabaseTables();
      notify("Base de données réinitialisée (0 donnée fictive)");
    },
  };

  const unread = data.messages.filter((m) => !m.read).length;
  const nav: NavItem[] = useMemo(
    () => [
      { id: "overview", label: "Vue d'ensemble", icon: LayoutGrid },
      { id: "creations", label: "Créations", icon: Gem, badge: data.creations.length },
      { id: "categories", label: "Catégories", icon: Layers },
      { id: "fittings", label: "Essayages", icon: CalendarHeart, badge: data.fittings.filter((f) => f.status !== "ANNULE").length },
      { id: "orders", label: "Commandes", icon: Scissors, badge: data.orders.filter((o) => o.status !== "LIVREE").length },
      { id: "concierge", label: "Conciergerie", icon: MessageSquareHeart, badge: unread || undefined },
      { id: "clients", label: "Clients", icon: Users },
      { id: "reviews", label: "Avis", icon: Star },
      { id: "settings", label: "Paramètres", icon: Settings2 },
    ],
    [data, unread]
  );

  /* Fermeture du menu rapide au clic extérieur */
  useEffect(() => {
    if (!quickOpen) return;
    const close = (e: MouseEvent) => !quickRef.current?.contains(e.target as Node) && setQuickOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [quickOpen]);

  /* Raccourci clavier Ctrl+K / Cmd+K pour la recherche globale */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === "Escape" && searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen]);

  /* Focus et animation GSAP d'ouverture de la recherche Spotlight */
  useLayoutEffect(() => {
    if (!searchOpen) return;
    const id = window.setTimeout(() => searchInputRef.current?.focus(), 40);
    const panel = spotlightRef.current;
    if (panel) {
      gsap.fromTo(
        panel,
        { y: -22, scale: 0.96, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.38, ease: "power3.out", clearProps: "transform,opacity" }
      );
    }
    return () => window.clearTimeout(id);
  }, [searchOpen]);

  /* GSAP — entrée du header + cascade des boutons de navigation */
  useLayoutEffect(() => {
    const c = gsap.context(() => {
      const tl = gsap.timeline();
      tl.from(".cd-header > *", {
        y: -16,
        opacity: 0,
        duration: 0.68,
        ease: "power3.out",
        stagger: 0.07,
        clearProps: "transform,opacity",
      }).from(
        ".cd-nav-btn",
        {
          y: -8,
          opacity: 0,
          duration: 0.42,
          ease: "power3.out",
          stagger: 0.028,
          clearProps: "transform,opacity",
        },
        "<0.14"
      );
    }, rootRef);
    return () => c.revert();
  }, []);

  /* GSAP — chorégraphie signature personnalisée selon chaque page du Dashboard */
  useLayoutEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const c = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { overwrite: "auto", force3D: true } });
      tl.timeScale(1.85);

      switch (tab) {
        case "overview": {
          // Vue d'ensemble : Cadran d'horlogerie + Bento radial + cercles concentriques + barres
          // Vue d'ensemble : Chorégraphie GSAP sur-mesure pour chaque carte du Bento (GPU-composited)
          const splineLine = el.querySelector<SVGPathElement>(".cd-spline-line");
          let splineLen = 0;
          if (splineLine) {
            try {
              splineLen = splineLine.getTotalLength();
              gsap.set(splineLine, { strokeDasharray: splineLen, strokeDashoffset: splineLen });
            } catch {
              splineLen = 0;
            }
          }

          tl.fromTo(
            ".cd-hero",
            { y: -14, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.48, ease: "power3.out", force3D: true, clearProps: "transform,opacity" }
          )
            .fromTo(
              ".cd-date-circle",
              { scale: 0.78, rotation: -22, opacity: 0 },
              { scale: 1, rotation: 0, opacity: 1, duration: 0.58, ease: "back.out(1.55)", force3D: true, clearProps: "transform,opacity" },
              "<0.04"
            )
            .fromTo(
              ".cd-cockpit-pill, .cd-cockpit-btn",
              { y: -8, opacity: 0, scale: 0.96 },
              { y: 0, opacity: 1, scale: 1, duration: 0.42, stagger: 0.045, ease: "power3.out", force3D: true, clearProps: "transform,opacity" },
              "<0.06"
            )
            .fromTo(
              ".cd-a-side",
              { x: -18, opacity: 0 },
              { x: 0, opacity: 1, duration: 0.48, ease: "power3.out", force3D: true, clearProps: "transform,opacity" },
              "-=0.32"
            )
            .fromTo(
              ".cd-a-card",
              { y: 26, scale: 0.965, opacity: 0 },
              { y: 0, scale: 1, opacity: 1, duration: 0.62, ease: "expo.out", force3D: true, clearProps: "transform,opacity" },
              "<0.03"
            )
            .fromTo(
              ".cd-fin-card",
              { y: 22, scale: 0.97, opacity: 0 },
              { y: 0, scale: 1, opacity: 1, duration: 0.56, stagger: 0.07, ease: "expo.out", force3D: true, clearProps: "transform,opacity" },
              "<0.05"
            )
            .fromTo(
              ".cd-a-lock, .cd-a-days, .cd-a-season",
              { y: 20, scale: 0.96, opacity: 0 },
              { y: 0, scale: 1, opacity: 1, duration: 0.54, stagger: 0.06, ease: "expo.out", force3D: true, clearProps: "transform,opacity" },
              "<0.05"
            )
            .fromTo(
              ".cd-a-stock",
              { y: 22, scale: 0.97, opacity: 0 },
              { y: 0, scale: 1, opacity: 1, duration: 0.58, ease: "expo.out", force3D: true, clearProps: "transform,opacity" },
              "<0.08"
            )
            .fromTo(
              ".cd-a-prof",
              { y: 24, scale: 0.97, opacity: 0 },
              { y: 0, scale: 1, opacity: 1, duration: 0.6, ease: "expo.out", force3D: true, clearProps: "transform,opacity" },
              "<0.06"
            )
            .fromTo(
              ".cd-a-act",
              { y: 26, scale: 0.975, opacity: 0 },
              { y: 0, scale: 1, opacity: 1, duration: 0.64, ease: "expo.out", force3D: true, clearProps: "transform,opacity" },
              "<0.06"
            )
            // Micro-animations internes de chaque visualisation
            .fromTo(
              ".cd-fin-bar i, .cd-dlv-fill",
              { scaleX: 0, transformOrigin: "left center" },
              { scaleX: 1, duration: 0.72, stagger: 0.06, ease: "expo.out", clearProps: "transform" },
              "-=0.42"
            )
            .fromTo(
              ".cd-dlv-step",
              { scale: 0.72, opacity: 0 },
              { scale: 1, opacity: 1, duration: 0.36, stagger: 0.035, ease: "back.out(1.6)", clearProps: "transform,opacity" },
              "<0.06"
            )
            .fromTo(
              ".cd-prof-donut svg",
              { scale: 0.86, rotation: -18, opacity: 0 },
              { scale: 1, rotation: 0, opacity: 1, duration: 0.72, ease: "expo.out", force3D: true, clearProps: "transform,opacity" },
              "<0.02"
            )
            .fromTo(
              ".cd-prof-bar-fill",
              { scaleX: 0, transformOrigin: "left center" },
              { scaleX: 1, duration: 0.66, stagger: 0.055, ease: "expo.out", clearProps: "transform" },
              "<0.08"
            )
            .fromTo(
              ".cd-act-grid > .cd-sub",
              { y: 14, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.46, stagger: 0.06, ease: "power3.out", force3D: true, clearProps: "transform,opacity" },
              "<0.04"
            )
            .fromTo(
              ".cd-act-bar-col i",
              { scaleY: 0, transformOrigin: "bottom center" },
              { scaleY: 1, duration: 0.56, stagger: 0.024, ease: "expo.out", clearProps: "transform" },
              "<0.08"
            );

          if (splineLine && splineLen > 0) {
            tl.to(
              splineLine,
              { strokeDashoffset: 0, duration: 0.9, ease: "power3.out", clearProps: "strokeDasharray,strokeDashoffset" },
              0.38
            )
              .fromTo(
                ".cd-spline-area",
                { opacity: 0 },
                { opacity: 1, duration: 0.6, ease: "power2.out", clearProps: "opacity" },
                0.52
              )
              .fromTo(
                ".cd-spline-node",
                { scale: 0, transformOrigin: "center center", opacity: 0 },
                { scale: 1, opacity: 1, duration: 0.36, stagger: 0.045, ease: "back.out(1.8)", clearProps: "transform,opacity" },
                0.58
              );
          }
          break;
        }

        case "creations": {
          // Créations : Défilé lookbook avec dévoilement rideau de soie vertical
          tl.fromTo(
            ".cd-page-head, .cd-toolbar",
            { x: -24, opacity: 0 },
            { x: 0, opacity: 1, duration: 0.55, ease: "power3.out", stagger: 0.08, clearProps: "transform,opacity" }
          ).fromTo(
            ".cd-creation",
            { y: 32, scale: 0.96, clipPath: "inset(16% 0% 0% 0% round 22px)", opacity: 0 },
            {
              y: 0,
              scale: 1,
              clipPath: "inset(0% 0% 0% 0% round 22px)",
              opacity: 1,
              duration: 0.72,
              ease: "power4.out",
              stagger: { amount: 0.36, from: "start" },
              clearProps: "transform,opacity,clipPath",
            },
            "-=0.32"
          );
          break;
        }

        case "categories": {
          // Catégories : Eventail 3D Haute Couture + apparition des pastilles en verre
          tl.fromTo(
            ".cd-page-head",
            { y: -18, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.5, ease: "power3.out", clearProps: "transform,opacity" }
          )
            .fromTo(
              ".cd-excellence-card",
              { y: 38, rotationY: -10, scale: 0.94, transformPerspective: 1100, opacity: 0 },
              {
                y: 0,
                rotationY: 0,
                scale: 1,
                opacity: 1,
                duration: 0.74,
                ease: "power3.out",
                stagger: 0.085,
                clearProps: "transform,opacity",
              },
              "-=0.25"
            )
            .fromTo(
              ".cd-excellence-pill, .cd-excellence-count-pill",
              { scale: 0.75, opacity: 0 },
              { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(1.7)", stagger: 0.03, clearProps: "transform,opacity" },
              "-=0.45"
            );
          break;
        }

        case "fittings": {
          // Essayages : Ruban hebdomadaire qui se déplie + fiches glissant depuis le salon
          tl.fromTo(
            ".cd-page-head",
            { y: -14, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.45, ease: "power3.out", clearProps: "transform,opacity" }
          )
            .fromTo(
              ".cd-week",
              { scaleX: 0.93, y: -10, opacity: 0 },
              { scaleX: 1, y: 0, opacity: 1, duration: 0.55, ease: "power3.out", clearProps: "transform,opacity" },
              "-=0.2"
            )
            .fromTo(
              ".cd-day",
              { y: 12, scale: 0.9, opacity: 0 },
              { y: 0, scale: 1, opacity: 1, duration: 0.4, ease: "back.out(1.5)", stagger: 0.035, clearProps: "transform,opacity" },
              "-=0.35"
            )
            .fromTo(
              ".cd-toolbar",
              { opacity: 0, y: 10 },
              { opacity: 1, y: 0, duration: 0.4, ease: "power2.out", clearProps: "transform,opacity" },
              "-=0.28"
            )
            .fromTo(
              ".cd-fitting",
              { x: 34, opacity: 0, scale: 0.97 },
              { x: 0, opacity: 1, scale: 1, duration: 0.6, ease: "power3.out", stagger: 0.06, clearProps: "transform,opacity" },
              "-=0.2"
            );
          break;
        }

        case "orders": {
          // Commandes : Balayage architectural gauche-droite + jauge d'acompte qui se remplit
          tl.fromTo(
            ".cd-page-head, .cd-toolbar",
            { x: -24, opacity: 0 },
            { x: 0, opacity: 1, duration: 0.48, ease: "power3.out", stagger: 0.07, clearProps: "transform,opacity" }
          )
            .fromTo(
              ".cd-order",
              { x: -34, opacity: 0 },
              { x: 0, opacity: 1, duration: 0.58, ease: "power3.out", stagger: 0.055, clearProps: "transform,opacity" },
              "-=0.25"
            )
            .fromTo(
              ".cd-progress i",
              { scaleX: 0, transformOrigin: "left center" },
              { scaleX: 1, duration: 0.65, ease: "power2.out", stagger: 0.04, clearProps: "transform" },
              "-=0.35"
            );
          break;
        }

        case "concierge": {
          // Conciergerie : Enveloppes privées qui émergent avec mise au point douce
          tl.fromTo(
            ".cd-page-head, .cd-toolbar",
            { y: -14, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.45, ease: "power3.out", stagger: 0.07, clearProps: "transform,opacity" }
          )
            .fromTo(
              ".cd-msg",
              { y: 26, rotationX: 7, transformPerspective: 900, opacity: 0, filter: "blur(3px)" },
              {
                y: 0,
                rotationX: 0,
                opacity: 1,
                filter: "blur(0px)",
                duration: 0.62,
                ease: "power3.out",
                stagger: 0.055,
                clearProps: "transform,opacity,filter",
              },
              "-=0.2"
            )
            .fromTo(
              ".cd-cg-card, .cd-msg-avatar",
              { y: 12, scale: 0.96, opacity: 0 },
              { y: 0, scale: 1, opacity: 1, duration: 0.32, ease: "power3.out", stagger: 0.025, clearProps: "transform,opacity" },
              "-=0.25"
            );
          break;
        }

        case "reviews": {
          // Avis : Cartes éditoriales alternées gauche/droite + scintillement des étoiles
          tl.fromTo(
            ".cd-page-head, .cd-toolbar",
            { y: -14, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.48, ease: "power3.out", stagger: 0.07, clearProps: "transform,opacity" }
          )
            .fromTo(
              ".cd-review-card",
              {
                x: (i: number) => (i % 2 === 0 ? -24 : 24),
                y: 18,
                rotation: (i: number) => (i % 2 === 0 ? -1.4 : 1.4),
                opacity: 0,
              },
              {
                x: 0,
                y: 0,
                rotation: 0,
                opacity: 1,
                duration: 0.64,
                ease: "power3.out",
                stagger: 0.07,
                clearProps: "transform,opacity",
              },
              "-=0.22"
            )
            .fromTo(
              ".cd-stars button.is-on",
              { scale: 0.4, opacity: 0 },
              { scale: 1, opacity: 1, duration: 0.35, ease: "back.out(2)", stagger: 0.018, clearProps: "transform,opacity" },
              "-=0.35"
            );
          break;
        }

        case "settings": {
          // Paramètres : Ouverture symétrique gauche / droite + équipe qui remonte
          tl.fromTo(
            ".cd-page-head",
            { y: -14, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.45, ease: "power3.out", clearProps: "transform,opacity" }
          )
            .fromTo(
              ".cd-settings-grid > form.cd-settings-card",
              { x: -28, opacity: 0 },
              { x: 0, opacity: 1, duration: 0.6, ease: "power3.out", clearProps: "transform,opacity" },
              "-=0.2"
            )
            .fromTo(
              ".cd-settings-col .cd-settings-card",
              { x: 28, opacity: 0 },
              { x: 0, opacity: 1, duration: 0.6, ease: "power3.out", stagger: 0.1, clearProps: "transform,opacity" },
              "<0.05"
            )
            .fromTo(
              ".cd-settings-grid > article.cd-span-2",
              { y: 28, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.6, ease: "power3.out", clearProps: "transform,opacity" },
              "-=0.35"
            )
            .fromTo(
              ".cd-member",
              { scale: 0.93, y: 12, opacity: 0 },
              { scale: 1, y: 0, opacity: 1, duration: 0.45, ease: "power2.out", stagger: 0.05, clearProps: "transform,opacity" },
              "-=0.3"
            );
          break;
        }

        default: {
          tl.fromTo(
            "[data-anim]",
            { y: 24, opacity: 0, scale: 0.98 },
            { y: 0, opacity: 1, scale: 1, duration: 0.65, ease: "power3.out", stagger: 0.05, clearProps: "transform,opacity" }
          );
        }
      }
    }, el);
    return () => c.revert();
  }, [tab]);

  /* Helpers GSAP partagés pour l'apparition et le survol fluide des menus */
  const moveHoverRibbon = useCallback((ind: HTMLElement | null, target: HTMLElement | null) => {
    if (!ind) return;
    if (!target) {
      gsap.to(ind, { opacity: 0, scale: 0.97, duration: 0.24, ease: "power2.out", overwrite: "auto" });
      return;
    }
    gsap.to(ind, {
      x: target.offsetLeft,
      y: target.offsetTop,
      width: target.offsetWidth,
      height: target.offsetHeight,
      opacity: 1,
      scale: 1,
      duration: 0.34,
      ease: "power3.out",
      overwrite: "auto",
    });
  }, []);

  const animateMenuEntrance = useCallback((panel: HTMLElement | null, itemSelector: string, origin: string) => {
    if (!panel) return;
    const tl = gsap.timeline();
    tl.fromTo(
      panel,
      { opacity: 0, y: -12, scale: 0.96, filter: "blur(6px)", transformOrigin: origin },
      { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 0.38, ease: "power3.out", clearProps: "transform,opacity,filter" }
    );
    const items = panel.querySelectorAll<HTMLElement>(itemSelector);
    if (items.length > 0) {
      tl.fromTo(
        items,
        { opacity: 0, x: -10 },
        { opacity: 1, x: 0, duration: 0.32, stagger: 0.028, ease: "power3.out", clearProps: "transform,opacity" },
        "<0.05"
      );
    }
  }, []);

  /* Indicateur actif + survol fluide des menus (Desktop, Mobile, Quick-create) */
  const navRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const navHoverRef = useRef<HTMLSpanElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileActiveRef = useRef<HTMLSpanElement>(null);
  const mobileHoverRef = useRef<HTMLSpanElement>(null);
  const quickMenuRef = useRef<HTMLDivElement>(null);
  const quickHoverRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const move = () => {
      const navEl = navRef.current;
      const btn = navEl?.querySelector<HTMLElement>(`[data-tab="${tab}"]`);
      const ind = indicatorRef.current;
      if (!navEl || !btn || !ind) return;
      gsap.to(ind, { x: btn.offsetLeft, width: btn.offsetWidth, duration: 0.55, ease: "power3.inOut", overwrite: "auto" });
      if (navEl.scrollWidth > navEl.clientWidth + 4) {
        const targetLeft = Math.max(0, btn.offsetLeft - (navEl.clientWidth - btn.offsetWidth) / 2);
        navEl.scrollTo({ left: targetLeft, behavior: "smooth" });
      }
    };
    move();
    window.addEventListener("resize", move);
    return () => window.removeEventListener("resize", move);
  }, [tab, nav]);

  // Synchronisation GSAP du menu mobile (apparition + cascade + pilule active)
  useLayoutEffect(() => {
    if (!menuOpen) return;
    const panel = mobileMenuRef.current;
    animateMenuEntrance(panel, "button", "top center");

    const activeBtn = panel?.querySelector<HTMLElement>(`[data-mobile-tab="${tab}"]`);
    const activeInd = mobileActiveRef.current;
    if (activeBtn && activeInd) {
      gsap.fromTo(
        activeInd,
        {
          x: activeBtn.offsetLeft,
          y: activeBtn.offsetTop,
          width: activeBtn.offsetWidth,
          height: activeBtn.offsetHeight,
          opacity: 0,
          scale: 0.96,
        },
        {
          opacity: 1,
          scale: 1,
          duration: 0.38,
          delay: 0.08,
          ease: "power3.out",
          overwrite: "auto",
        }
      );
    }
  }, [menuOpen, tab, animateMenuEntrance]);

  // Synchronisation GSAP du menu rapide (+)
  useLayoutEffect(() => {
    if (!quickOpen) return;
    animateMenuEntrance(quickMenuRef.current, "button", "top right");
  }, [quickOpen, animateMenuEntrance]);

  const spotlightResults = useMemo(() => {
    const iconByTab: Record<TabId, LucideIcon> = {
      overview: LayoutGrid,
      creations: Gem,
      categories: Layers,
      fittings: CalendarHeart,
      orders: Scissors,
      concierge: MessageSquareHeart,
      clients: Users,
      reviews: Star,
      settings: Settings2,
    };
    return searchDashboardInstant(data, search, {
      limit: 10,
      formatEuro: euro,
      formatDate: fmtDay,
    }).map((hit) => ({
      id: hit.id,
      tab: hit.tab,
      kind: hit.kind,
      title: hit.title,
      sub: hit.sub,
      icon: iconByTab[hit.tab],
    }));
  }, [search, data]);

  const runSearch = () => {
    const q = search.trim();
    if (!q) return;
    if (spotlightResults[0]) {
      goTo(spotlightResults[0].tab, `open:${spotlightResults[0].id}`);
      setSearch("");
      setSearchOpen(false);
      return;
    }
    const lq = q.toLowerCase();
    let target: TabId = "creations";
    if (data.orders.some((o) => `${o.ref} ${o.client} ${o.creation}`.toLowerCase().includes(lq))) target = "orders";
    else if (data.fittings.some((f) => `${f.client} ${f.salon} ${f.type}`.toLowerCase().includes(lq))) target = "fittings";
    else if (data.messages.some((m) => `${m.name} ${m.subject}`.toLowerCase().includes(lq))) target = "concierge";
    goTo(target, `search:${q}`);
    setSearch("");
    setSearchOpen(false);
  };

  const View = { overview: Overview, creations: Creations, categories: Categories, fittings: Fittings, orders: Orders, concierge: Concierge, clients: Clients, reviews: Reviews, settings: Settings }[tab];

  if (!authUser) return null;

  if (authUser.role === "cliente") {
    return (
      <ClientOrderTracker
        user={authUser}
        data={data}
        theme={theme}
        setTheme={setTheme}
        onUserUpdated={setAuthUser}
      />
    );
  }

  return (
    <DashContext.Provider value={ctx}>
      <div ref={rootRef} className={cx("cd-root", theme === "dark" && "is-dark")}>
        <div className="cd-frame">
          {/* ============================ HEADER ============================ */}
          <header className="cd-header">
            <div className="cd-brand-wrap">
              <button type="button" className={cx("cd-icon-btn cd-burger", menuOpen && "is-open")} onClick={() => setMenuOpen((o) => !o)} aria-label="Menu" aria-expanded={menuOpen}>
                <span />
                <span />
              </button>
              <Link to="/home" className="cd-brand" title="Maison Incandescence — Retour à la vitrine" aria-label="Maison Incandescence — Retour à la vitrine">
                <span className="cd-brand-mark" style={{ overflow: "hidden", padding: 0, borderRadius: "50%" }}>
                  <img
                    src="/logo-maison.jpg"
                    alt="Maison Incandescence"
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                </span>
              </Link>
            </div>

            <nav
              className="cd-nav"
              ref={navRef}
              aria-label="Menus du dashboard"
              onMouseLeave={() => moveHoverRibbon(navHoverRef.current, null)}
            >
              <span className="cd-nav-hover-indicator" ref={navHoverRef} aria-hidden="true" />
              <span className="cd-nav-indicator" ref={indicatorRef} aria-hidden="true" />
              {nav.map((n) => {
                const Icon = n.icon;
                const active = tab === n.id;
                return (
                  <button
                    key={n.id}
                    data-tab={n.id}
                    type="button"
                    className={cx("cd-nav-btn", active && "is-active")}
                    onMouseEnter={(e) => moveHoverRibbon(navHoverRef.current, active ? null : e.currentTarget)}
                    onFocus={(e) => moveHoverRibbon(navHoverRef.current, active ? null : e.currentTarget)}
                    onClick={() => goTo(n.id)}
                    aria-current={active ? "page" : undefined}
                  >
                    <Icon size={15} />
                    <span>{n.label}</span>
                    {n.badge !== undefined && <em>{n.badge}</em>}
                  </button>
                );
              })}
            </nav>

            <div className="cd-header-right">
              <button
                type="button"
                className="cd-icon-btn cd-search-trigger"
                onClick={() => setSearchOpen(true)}
                aria-label="Rechercher dans l'atelier"
                title="Rechercher dans l'atelier (Ctrl+K)"
              >
                <Search size={17} />
              </button>

              <NotificationCenter onNavigate={goTo} />

              <div className="cd-quick" ref={quickRef}>
                <button type="button" className="cd-icon-btn" onClick={() => setQuickOpen((o) => !o)} aria-label="Création rapide" aria-expanded={quickOpen}>
                  <Plus size={18} />
                </button>
                {quickOpen && (
                  <div
                    ref={quickMenuRef}
                    className="cd-quick-menu"
                    onMouseLeave={() => moveHoverRibbon(quickHoverRef.current, null)}
                  >
                    <span ref={quickHoverRef} className="cd-menu-hover-indicator" aria-hidden="true" />
                    <button
                      type="button"
                      onMouseEnter={(e) => moveHoverRibbon(quickHoverRef.current, e.currentTarget)}
                      onFocus={(e) => moveHoverRibbon(quickHoverRef.current, e.currentTarget)}
                      onClick={() => goTo("orders", "create")}
                    >
                      <Scissors size={15} /> Nouvelle commande
                    </button>
                    <button
                      type="button"
                      onMouseEnter={(e) => moveHoverRibbon(quickHoverRef.current, e.currentTarget)}
                      onFocus={(e) => moveHoverRibbon(quickHoverRef.current, e.currentTarget)}
                      onClick={() => goTo("fittings", "create")}
                    >
                      <CalendarHeart size={15} /> Nouvel essayage
                    </button>
                    <button
                      type="button"
                      onMouseEnter={(e) => moveHoverRibbon(quickHoverRef.current, e.currentTarget)}
                      onFocus={(e) => moveHoverRibbon(quickHoverRef.current, e.currentTarget)}
                      onClick={() => goTo("creations", "create")}
                    >
                      <Gem size={15} /> Nouvelle création
                    </button>
                  </div>
                )}
              </div>

              <button type="button" className="cd-icon-btn" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Changer de thème">
                {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
              </button>

              <button ref={dashProfileBtnRef} type="button" className="cd-user" onClick={() => setProfilePopupOpen((o) => !o)}>
                {(authUser?.avatar || data.profile.avatar) ? (
                  <img src={authUser?.avatar || data.profile.avatar} alt={authUser?.fullName || data.profile.name} />
                ) : (
                  <span className="cd-user-fallback" style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(155,82,44,0.16)", color: "var(--cd-accent, #9b522c)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 12 }}>
                    {(authUser?.fullName || data.profile.name || "MI").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span>
                  <strong>{authUser?.fullName || data.profile.name || "Atelier"}</strong>
                  <small>{authUser ? roleLabelFr(authUser.role) : data.profile.role || "Direction"}</small>
                </span>
              </button>

              <Link to="/home" className="cd-icon-btn cd-store-link" aria-label="Vitrine publique" title="Vitrine publique">
                <Store size={17} />
              </Link>
            </div>
          </header>

          {/* Menu mobile plein écran */}
          {menuOpen && (
            <div
              ref={mobileMenuRef}
              className="cd-mobile-menu"
              onMouseLeave={() => moveHoverRibbon(mobileHoverRef.current, null)}
            >
              <span ref={mobileHoverRef} className="cd-mobile-hover-indicator" aria-hidden="true" />
              <span ref={mobileActiveRef} className="cd-mobile-active-indicator" aria-hidden="true" />
              <button
                type="button"
                className="cd-mobile-search-btn"
                onMouseEnter={(e) => moveHoverRibbon(mobileHoverRef.current, e.currentTarget)}
                onFocus={(e) => moveHoverRibbon(mobileHoverRef.current, e.currentTarget)}
                onClick={() => {
                  setMenuOpen(false);
                  setSearchOpen(true);
                }}
              >
                <Search size={16} />
                <span>Rechercher dans l&apos;atelier…</span>
                <kbd>⌘K</kbd>
              </button>
              {nav.map((n) => {
                const Icon = n.icon;
                const active = tab === n.id;
                return (
                  <button
                    key={n.id}
                    data-mobile-tab={n.id}
                    type="button"
                    className={cx(active && "is-active")}
                    onMouseEnter={(e) => moveHoverRibbon(mobileHoverRef.current, active ? null : e.currentTarget)}
                    onFocus={(e) => moveHoverRibbon(mobileHoverRef.current, active ? null : e.currentTarget)}
                    onClick={() => goTo(n.id)}
                  >
                    <Icon size={17} />
                    <span>{n.label}</span>
                    {n.badge !== undefined && <em>{n.badge}</em>}
                  </button>
                );
              })}
            </div>
          )}

          {/* Modale Recherche Globale Spotlight Atelier (déplacée hors du header) */}
          {searchOpen &&
            createPortal(
              <div
                className="cd-spotlight-backdrop"
                role="dialog"
                aria-modal="true"
                aria-label="Recherche globale dans l'atelier"
                onMouseDown={(e) => e.target === e.currentTarget && setSearchOpen(false)}
              >
                <div ref={spotlightRef} className="cd-spotlight-panel">
                  <div className="cd-spotlight-head">
                    <span className="cd-spotlight-kicker">
                      <Sparkles size={13} /> Recherche Atelier · Maison Incandescence
                    </span>
                    <button type="button" className="cd-icon-btn cd-icon-btn-sm" onClick={() => setSearchOpen(false)} aria-label="Fermer la recherche">
                      <X size={15} />
                    </button>
                  </div>

                  <div className="cd-spotlight-input-wrap">
                    <span className="cd-search-ico">
                      <Search size={17} />
                    </span>
                    <div className="input-effect">
                      <input
                        ref={searchInputRef}
                        className={cx("effect-21", search && "has-content")}
                        value={search}
                        placeholder=""
                        aria-label="Rechercher dans l'atelier"
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && runSearch()}
                      />
                      <label>Rechercher…</label>
                      <span className="focus-border">
                        <i />
                      </span>
                    </div>
                    {search && (
                      <button type="button" className="cd-spotlight-clear" onClick={() => setSearch("")} aria-label="Effacer">
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  <div className="cd-spotlight-body">
                    {!search.trim() ? (
                      <div className="cd-spotlight-hints">
                        <small className="cd-muted">Accès directs rapides :</small>
                        <div className="cd-spotlight-pills">
                          <button type="button" onClick={() => { setSearchOpen(false); goTo("creations"); }}>
                            <Gem size={13} /> Catalogue Créations
                          </button>
                          <button type="button" onClick={() => { setSearchOpen(false); goTo("orders"); }}>
                            <Scissors size={13} /> Dossiers en confection
                          </button>
                          <button type="button" onClick={() => { setSearchOpen(false); goTo("fittings"); }}>
                            <CalendarHeart size={13} /> Planning Essayages
                          </button>
                          <button type="button" onClick={() => { setSearchOpen(false); goTo("concierge"); }}>
                            <MessageSquareHeart size={13} /> Conciergerie VIP
                          </button>
                        </div>
                      </div>
                    ) : spotlightResults.length === 0 ? (
                      <p className="cd-spotlight-empty">Aucun résultat dans l&apos;atelier pour « {search} ».</p>
                    ) : (
                      <ul className="cd-spotlight-results">
                        {spotlightResults.map((r) => {
                          const RIcon = r.icon;
                          return (
                            <li key={`${r.tab}-${r.id}`}>
                              <button
                                type="button"
                                onClick={() => {
                                  goTo(r.tab, `open:${r.id}`);
                                  setSearch("");
                                  setSearchOpen(false);
                                }}
                              >
                                <span className="cd-spotlight-res-ico">
                                  <RIcon size={15} />
                                </span>
                                <span className="cd-spotlight-res-txt">
                                  <strong>{r.title}</strong>
                                  <small>{r.sub}</small>
                                </span>
                                <span className="cd-badge">{r.kind}</span>
                                <ArrowUpRight size={14} />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              </div>,
              document.querySelector(".cd-root") ?? document.body
            )}

          {/* ============================ VUE ACTIVE ============================ */}
          <main ref={viewRef} className="cd-view" key={tab}>
            <View />
          </main>
        </div>

        {/* Toasts */}
        <div className="cd-toasts" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={cx("cd-toast", t.tone === "warn" && "is-warn")}>
              <span>{t.text}</span>
              <button type="button" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Fermer">
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <UserProfilePopup
        open={profilePopupOpen}
        user={authUser}
        anchorRef={dashProfileBtnRef}
        onClose={() => setProfilePopupOpen(false)}
        onUserUpdated={setAuthUser}
      />
    </DashContext.Provider>
  );
}
