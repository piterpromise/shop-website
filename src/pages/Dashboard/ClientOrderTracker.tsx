import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger)
}
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CalendarHeart,
  Check,
  Clock3,
  Gem,
  MapPin,
  Moon,
  RefreshCw,
  Scissors,
  Sparkles,
  Sun,
} from "lucide-react"
import {
  FITTING_STATUS_LABEL,
  STATUS_LABEL,
  STEP_LABEL,
  STEPS,
  daysUntil,
  euro,
  fmtDay,
  isoDay,
  saveData,
  type DashData,
  type Order,
  type Step,
} from "./store"
import { fetchDashboardFromDb } from "./data/repository"
import UserProfilePopup from "@/components/UserProfilePopup"
import type { AuthUser } from "@/lib/authSession"
import "./ClientOrderTracker.css"

function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  d.setDate(d.getDate() + days)
  return isoDay(d)
}

interface ClientOrderTrackerProps {
  user: AuthUser
  data: DashData
  theme: "light" | "dark"
  setTheme: (t: "light" | "dark") => void
  onUserUpdated: (u: AuthUser) => void
}

function getOrderProgressPct(order: Order): number {
  if (order.status === "LIVREE") return 100
  if (order.status === "PRETE") return 95
  const idx = STEPS.indexOf(order.step)
  if (idx === -1) return 20
  return Math.round(((idx + 1) / STEPS.length) * 100)
}

export default function ClientOrderTracker({
  user,
  data,
  theme,
  setTheme,
  onUserUpdated,
}: ClientOrderTrackerProps) {
  const navigate = useNavigate()
  const rootRef = useRef<HTMLDivElement>(null)
  const userPillRef = useRef<HTMLButtonElement>(null)
  const [liveData, setLiveData] = useState<DashData>(data)
  const [syncing, setSyncing] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [selectedOrderId, setSelectedOrderId] = useState<string>("")
  const [headerScrolled, setHeaderScrolled] = useState(false)
  const exitingRef = useRef(false)
  const toggleBarRef = useRef<HTMLDivElement>(null)
  const toggleSliderRef = useRef<HTMLSpanElement>(null)
  const toggleBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const curtainRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onScroll = () => setHeaderScrolled(window.scrollY > 14)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    setLiveData(data)
  }, [data])

  const syncFromAtelier = useCallback(async () => {
    setSyncing(true)
    try {
      const fresh = await fetchDashboardFromDb()
      if (fresh) {
        setLiveData(fresh)
        saveData(fresh)
      }
    } catch {
      /* ignore transient */
    } finally {
      setSyncing(false)
    }
  }, [])

  // Synchronisation temps réel toutes les 8s + focus/visibilité avec le Dashboard Couturière/Admin
  useEffect(() => {
    void syncFromAtelier()
    const onVisible = () => {
      if (document.visibilityState === "visible") void syncFromAtelier()
    }
    const onFocus = () => void syncFromAtelier()
    const timer = window.setInterval(() => {
      void syncFromAtelier()
    }, 8000)
    const onStorage = () => void syncFromAtelier()
    window.addEventListener("storage", onStorage)
    window.addEventListener("focus", onFocus)
    window.addEventListener("online", onFocus)
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener("storage", onStorage)
      window.removeEventListener("focus", onFocus)
      window.removeEventListener("online", onFocus)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [syncFromAtelier])

  const norm = (s?: string) => (s || "").trim().toLowerCase()
  const normPhone = (p?: string) => (p || "").replace(/\D/g, "").slice(-9)

  const myOrders = useMemo(() => {
    const uEmail = norm(user.email)
    const uPhone = normPhone(user.phone)
    const uName = norm(user.fullName)
    return liveData.orders.filter(
      (o) =>
        (uEmail && norm(o.email) === uEmail) ||
        (uPhone && normPhone(o.phone) === uPhone) ||
        (uName && norm(o.client) === uName)
    )
  }, [liveData.orders, user])

  const myFittings = useMemo(() => {
    const uPhone = normPhone(user.phone)
    const uName = norm(user.fullName)
    return liveData.fittings
      .filter(
        (f) =>
          (uPhone && normPhone(f.phone) === uPhone) ||
          (uName && norm(f.client) === uName)
      )
      .sort((a, b) => a.date.localeCompare(b.date))
  }, [liveData.fittings, user])

  // Sélection par défaut de la première tenue pour piloter les 2 graphiques
  useEffect(() => {
    if (myOrders.length === 0) {
      if (selectedOrderId) setSelectedOrderId("")
      return
    }
    if (!selectedOrderId || !myOrders.some((o) => o.id === selectedOrderId)) {
      setSelectedOrderId(myOrders[0].id)
    }
  }, [myOrders, selectedOrderId])

  const activeOrder = useMemo(
    () => myOrders.find((o) => o.id === selectedOrderId) ?? myOrders[0] ?? null,
    [myOrders, selectedOrderId]
  )

  const avgProgress = useMemo(() => {
    if (myOrders.length === 0) return myFittings.length > 0 ? 20 : 0
    const sum = myOrders.reduce((acc, o) => acc + getOrderProgressPct(o), 0)
    return Math.round(sum / myOrders.length)
  }, [myOrders, myFittings.length])

  const nextFitting = myFittings.find((f) => f.status !== "ANNULE") ?? null

  // Courbe SVG d'avancement sur les 5 étapes couture (synchronisée sur la tenue choisie)
  const activeOrderPct = activeOrder ? getOrderProgressPct(activeOrder) : avgProgress
  const activeStageIndex = useMemo(() => {
    if (activeOrder) {
      return activeOrder.status === "LIVREE" ? 4 : Math.max(0, STEPS.indexOf(activeOrder.step))
    }
    return myFittings.length > 0 ? 0 : -1
  }, [activeOrder, myFittings.length])

  // Analyse Ratio Échéance vs Évolution du travail pour la tenue sélectionnée
  const deadlineAnalysis = useMemo(() => {
    if (!activeOrder) {
      return {
        workPct: 0,
        timeElapsedPct: 0,
        paceRatio: 100,
        remainingDays: 0,
        delayDays: 0,
        effectiveDue: "",
        tone: "on-track" as "ahead" | "on-track" | "watch",
        statusLabel: "En attente de commande",
      }
    }
    const workPct = getOrderProgressPct(activeOrder)
    const delayDays = activeOrder.delayDays ?? 0
    const effectiveDue = delayDays > 0 ? addDaysIso(activeOrder.dueDate, delayDays) : activeOrder.dueDate
    const remainingDays = daysUntil(effectiveDue)
    const cycleDays = Math.max(21, remainingDays + 14)
    const timeElapsedPct =
      remainingDays <= 0
        ? 100
        : Math.max(8, Math.min(96, Math.round(((cycleDays - remainingDays) / cycleDays) * 100)))
    const paceRatio = Math.min(180, Math.round((workPct / Math.max(10, timeElapsedPct)) * 100))

    let tone: "ahead" | "on-track" | "watch" = "on-track"
    let statusLabel = "Rythme conforme à l'échéance"
    if (workPct >= 95 || paceRatio >= 112) {
      tone = "ahead"
      statusLabel = "En avance sur l'échéance"
    } else if (delayDays > 0 || paceRatio < 82) {
      tone = "watch"
      statusLabel =
        delayDays > 0
          ? `Marge d'imprévu (+${delayDays}j)`
          : "Cadence atelier à surveiller"
    }

    return {
      workPct,
      timeElapsedPct,
      paceRatio,
      remainingDays,
      delayDays,
      effectiveDue,
      tone,
      statusLabel,
    }
  }, [activeOrder])

  const stageNodes = useMemo(
    () => [
      { step: "ESQUISSE" as Step, x: 40, y: 120, pct: 20 },
      { step: "TOILE" as Step, x: 185, y: 96, pct: 40 },
      { step: "COUPE" as Step, x: 330, y: 68, pct: 60 },
      { step: "BRODERIE" as Step, x: 475, y: 42, pct: 80 },
      { step: "FINITIONS" as Step, x: 620, y: 20, pct: 100 },
    ],
    []
  )

  const splinePath =
    "M 40 120 C 110 114, 120 102, 185 96 C 250 90, 265 76, 330 68 C 395 60, 410 48, 475 42 C 540 36, 560 26, 620 20"
  const areaPath = `${splinePath} L 620 148 L 40 148 Z`

  // Courbes SVG du graphique Ratio Échéance vs Évolution du travail (viewBox 0 0 560 165)
  const ratioGeometry = useMemo(() => {
    const startX = 42
    const endX = 520
    const baseY = 132
    const topY = 22
    const spanY = baseY - topY

    const toY = (pct: number) => Math.round(baseY - (Math.max(0, Math.min(100, pct)) / 100) * spanY)
    const timeX = Math.round(startX + (deadlineAnalysis.timeElapsedPct / 100) * (endX - startX))
    const timeY = toY(deadlineAnalysis.timeElapsedPct)
    const workY = toY(deadlineAnalysis.workPct)

    // Courbe cible (échéance idéale de 0% à 100%)
    const targetPath = `M ${startX} ${baseY} C 180 ${baseY - 26}, 360 ${topY + 26}, ${endX} ${topY}`
    // Courbe réelle d'avancement travail jusqu'au point temps actuel
    const midX = Math.round((startX + timeX) / 2)
    const midY = Math.round((baseY + workY) / 2 + 8)
    const workPath = `M ${startX} ${baseY} Q ${midX} ${midY}, ${timeX} ${workY}`
    const workArea = `${workPath} L ${timeX} ${baseY} L ${startX} ${baseY} Z`

    return { startX, endX, baseY, topY, timeX, timeY, workY, targetPath, workPath, workArea }
  }, [deadlineAnalysis.timeElapsedPct, deadlineAnalysis.workPct])

  // Glissement GSAP de la pastille active dans le menu toggle des tenues
  useLayoutEffect(() => {
    if (!activeOrder) return
    const slider = toggleSliderRef.current
    const btn = toggleBtnRefs.current[activeOrder.id]
    if (!slider || !btn) return
    gsap.to(slider, {
      x: btn.offsetLeft,
      width: btn.offsetWidth,
      opacity: 1,
      duration: 0.3,
      ease: "power3.out",
      force3D: true,
      overwrite: "auto",
    })
  }, [activeOrder, myOrders.length])

  // Ré-animation GSAP fluide des 2 courbes dès qu'on change de tenue dans le toggle
  useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const splineEl = el.querySelector<SVGPathElement>(".cot-spline-active")
    if (splineEl) {
      try {
        const len = splineEl.getTotalLength()
        const targetOffset =
          activeStageIndex < 0
            ? len
            : len * (1 - Math.min(1, (activeStageIndex + 1) / STEPS.length))
        gsap.killTweensOf(splineEl)
        gsap.fromTo(
          splineEl,
          { strokeDasharray: len, strokeDashoffset: len },
          { strokeDashoffset: targetOffset, duration: 0.52, ease: "power3.out" }
        )
      } catch {
        /* ignore */
      }
    }

    const ratioEl = el.querySelector<SVGPathElement>(".cot-ratio-work-path")
    if (ratioEl) {
      try {
        const len = ratioEl.getTotalLength()
        gsap.killTweensOf(ratioEl)
        gsap.fromTo(
          ratioEl,
          { strokeDasharray: len, strokeDashoffset: len },
          { strokeDashoffset: 0, duration: 0.56, ease: "power3.out" }
        )
      } catch {
        /* ignore */
      }
    }

    const dots = el.querySelectorAll<SVGGElement>(".cot-stage-dot, .cot-ratio-dot")
    if (dots.length > 0) {
      gsap.fromTo(
        dots,
        { scale: 0.65, opacity: 0.2, transformOrigin: "center center" },
        { scale: 1, opacity: 1, duration: 0.28, stagger: 0.03, ease: "back.out(1.7)", clearProps: "transform,opacity" }
      )
    }
  }, [activeOrder?.id, activeStageIndex, deadlineAnalysis.workPct, deadlineAnalysis.timeElapsedPct])

  // Toute nouvelle chorégraphie GSAP d'entrée "Voile de Soie & Convergence" (100% GPU, compatible React StrictMode)
  useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { force3D: true, overwrite: "auto" } })
      const curtain = curtainRef.current
      if (curtain) {
        tl.fromTo(
          curtain,
          { clipPath: "inset(0% 0% 0% 0%)", autoAlpha: 1 },
          {
            clipPath: "inset(0% 0% 100% 0%)",
            autoAlpha: 0,
            duration: 0.42,
            ease: "expo.inOut",
          },
          0
        )
      }

      tl.fromTo(
        ".cot-header",
        { y: -26, opacity: 0, scale: 0.985, xPercent: -50 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          xPercent: -50,
          duration: 0.36,
          ease: "power3.out",
          clearProps: "opacity,scale",
        },
        0.08
      )
        .fromTo(
          ".cot-hero-card",
          { y: 22, opacity: 0, clipPath: "inset(0% 0% 100% 0% round 26px)" },
          {
            y: 0,
            opacity: 1,
            clipPath: "inset(0% 0% 0% 0% round 26px)",
            duration: 0.44,
            ease: "power4.out",
            clearProps: "transform,opacity,clipPath",
          },
          0.1
        )
        .fromTo(
          ".cot-hero-copy > *",
          { x: -16, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            duration: 0.3,
            stagger: 0.045,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
          0.2
        )
        .fromTo(
          ".cot-kpi",
          { y: 18, scale: 0.92, opacity: 0 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.32,
            stagger: 0.05,
            ease: "back.out(1.6)",
            clearProps: "transform,opacity",
          },
          0.22
        )
        .fromTo(
          ".cot-outfit-toggle-bar",
          { y: 14, opacity: 0, scale: 0.985 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.28,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
          0.26
        )
        .fromTo(
          ".cot-charts-grid > :first-child",
          { x: -24, opacity: 0, scale: 0.975 },
          {
            x: 0,
            opacity: 1,
            scale: 1,
            duration: 0.38,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
          0.28
        )
        .fromTo(
          ".cot-charts-grid > :last-child",
          { x: 24, opacity: 0, scale: 0.975 },
          {
            x: 0,
            opacity: 1,
            scale: 1,
            duration: 0.38,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
          0.28
        )
    }, rootRef)

    return () => ctx.revert()
  }, [])

  // GSAP ScrollTrigger bidirectionnel (scroll-down & scroll-up) sur les cartes en bas de page
  useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const ctx = gsap.context(() => {
      el.querySelectorAll<HTMLElement>(".cot-section").forEach((sec) => {
        const head = sec.querySelector<HTMLElement>(".cot-section-head")
        const cards = sec.querySelectorAll<HTMLElement>(".cot-order-card, .cot-fitting-card, .cot-empty-card")

        if (head) {
          gsap.fromTo(
            head,
            { y: 28, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.42,
              ease: "power3.out",
              force3D: true,
              scrollTrigger: {
                trigger: head,
                start: "top 92%",
                end: "bottom 6%",
                toggleActions: "play reverse play reverse",
                fastScrollEnd: true,
                invalidateOnRefresh: true,
              },
            }
          )
        }

        if (cards.length > 0) {
          gsap.fromTo(
            cards,
            { y: 44, scale: 0.955, opacity: 0 },
            {
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.46,
              stagger: 0.07,
              ease: "power3.out",
              force3D: true,
              scrollTrigger: {
                trigger: cards[0],
                start: "top 92%",
                end: "bottom 5%",
                toggleActions: "play reverse play reverse",
                fastScrollEnd: true,
                invalidateOnRefresh: true,
              },
            }
          )
        }
      })

      // Animation des jauges circulaires SVG synchronisée au scroll
      el.querySelectorAll<SVGCircleElement>(".cot-ring-fill").forEach((circle) => {
        const target = Number(circle.dataset.offset ?? 0)
        const total = Number(circle.dataset.total ?? 176)
        const card = circle.closest(".cot-order-card")
        gsap.fromTo(
          circle,
          { strokeDashoffset: total },
          {
            strokeDashoffset: target,
            duration: 0.65,
            ease: "power3.out",
            scrollTrigger: card
              ? {
                  trigger: card,
                  start: "top 92%",
                  end: "bottom 5%",
                  toggleActions: "play reverse play reverse",
                  fastScrollEnd: true,
                  invalidateOnRefresh: true,
                }
              : undefined,
          }
        )
      })
    }, rootRef)

    const refreshId = window.setTimeout(() => ScrollTrigger.refresh(), 120)
    return () => {
      window.clearTimeout(refreshId)
      ctx.revert()
    }
  }, [myOrders.length, myFittings.length])

  // Toute nouvelle chorégraphie GSAP de sortie "Divergence & Voile de Soie"
  const leaveWithGsap = (to: string) => {
    if (exitingRef.current) return
    exitingRef.current = true
    const el = rootRef.current
    if (!el) {
      navigate(to)
      return
    }
    const curtain = curtainRef.current
    const tl = gsap.timeline({
      defaults: { force3D: true },
      onComplete: () => navigate(to),
    })

    tl.to(
      ".cot-header",
      { y: -24, opacity: 0, duration: 0.2, ease: "power2.in" },
      0
    )
      .to(
        ".cot-charts-grid > :first-child",
        { x: -26, opacity: 0, scale: 0.97, duration: 0.22, ease: "power2.in" },
        0.02
      )
      .to(
        ".cot-charts-grid > :last-child",
        { x: 26, opacity: 0, scale: 0.97, duration: 0.22, ease: "power2.in" },
        0.02
      )
      .to(
        ".cot-hero-card, .cot-outfit-toggle-bar, .cot-order-card, .cot-fitting-card",
        { y: -14, scale: 0.975, opacity: 0, duration: 0.22, stagger: 0.018, ease: "power2.in" },
        0.03
      )

    if (curtain) {
      tl.fromTo(
        curtain,
        { clipPath: "inset(100% 0% 0% 0%)", autoAlpha: 1 },
        { clipPath: "inset(0% 0% 0% 0%)", autoAlpha: 1, duration: 0.28, ease: "expo.inOut" },
        0.08
      )
    }
  }

  const initials = (user.fullName || "MI")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()

  return (
    <div ref={rootRef} className={`cot-root ${theme === "dark" ? "is-dark" : ""}`}>
      <div ref={curtainRef} className="cot-curtain" aria-hidden="true" />
      <div className="cot-shell">
        {/* Barre supérieure dédiée Cliente (90vw, fixed, légèrement transparente au scroll) */}
        <header className={`cot-header ${headerScrolled ? "is-scrolled" : ""}`}>
          <div className="cot-header-left">
            <button
              type="button"
              className="cot-back-btn"
              onClick={() => leaveWithGsap("/home")}
            >
              <ArrowLeft size={16} />
              <span>Retour à la Maison</span>
            </button>
            <div className="cot-brand">
              <img src="/logo-maison.jpg" alt="Maison Incandescence" />
              <div>
                <strong>Maison Incandescence</strong>
                <small>Espace Suivi Confection</small>
              </div>
            </div>
          </div>

          <div className="cot-header-right">
            <button
              type="button"
              className={`cot-live-pill ${syncing ? "is-syncing" : ""}`}
              onClick={() => void syncFromAtelier()}
              title="Synchronisé en temps réel avec l'atelier"
            >
              <i className="cot-live-dot" />
              <RefreshCw size={12} />
              <span>En direct</span>
            </button>

            <button
              type="button"
              className="cot-icon-btn"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label="Changer de thème"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <button
              ref={userPillRef}
              type="button"
              className="cot-user-pill"
              onClick={() => setProfileOpen((o) => !o)}
              title="Ouvrir mon profil"
            >
              <span className="cot-user-avatar">
                {user.avatar ? <img src={user.avatar} alt={user.fullName} /> : <span>{initials}</span>}
              </span>
              <span className="cot-user-meta">
                <strong>{user.fullName}</strong>
                <small>Cliente</small>
              </span>
            </button>
          </div>
        </header>

        {/* Hero Bienvenue + KPIs */}
        <section className="cot-hero-card">
          <div className="cot-hero-copy">
            <span className="cot-kicker">
              <Sparkles size={13} /> Carnet de Confection Personnel
            </span>
            <h1>Bonjour {user.fullName.split(" ")[0]},</h1>
            <p>
              Suivez en temps réel chaque étape de façonnage de vos créations sur-mesure à notre
              atelier de Yaoundé.
            </p>
          </div>

          <div className="cot-kpis">
            <div className="cot-kpi">
              <small>Commandes</small>
              <strong>{myOrders.length}</strong>
              <span>pièce{myOrders.length > 1 ? "s" : ""} suivie{myOrders.length > 1 ? "s" : ""}</span>
            </div>
            <div className="cot-kpi is-accent">
              <small>Avancement moyen</small>
              <strong>{avgProgress}%</strong>
              <span>façonnage atelier</span>
            </div>
            <div className="cot-kpi">
              <small>Essayages</small>
              <strong>{myFittings.length}</strong>
              <span>{nextFitting ? `${fmtDay(nextFitting.date)} · ${nextFitting.time}` : "à planifier"}</span>
            </div>
          </div>
        </section>

        {/* Menu Toggle par tenue pour basculer les 2 courbes */}
        {myOrders.length > 0 && (
          <div className="cot-outfit-toggle-bar" role="tablist" aria-label="Sélectionner une tenue pour analyser sa courbe">
            <span className="cot-outfit-toggle-caption">Tenue analysée</span>
            <div ref={toggleBarRef} className="cot-outfit-toggle-track">
              <span ref={toggleSliderRef} className="cot-outfit-toggle-slider" aria-hidden="true" />
              {myOrders.map((o) => {
                const isSelected = activeOrder?.id === o.id
                const shortTitle = o.creation.split("(")[0].trim()
                const pct = getOrderProgressPct(o)
                return (
                  <button
                    key={o.id}
                    ref={(el) => {
                      toggleBtnRefs.current[o.id] = el
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`cot-outfit-toggle-btn ${isSelected ? "is-active" : ""}`}
                    onClick={() => setSelectedOrderId(o.id)}
                  >
                    {o.image && <img src={o.image} alt="" className="cot-toggle-thumb" />}
                    <span className="cot-toggle-label">{shortTitle}</span>
                    <span className="cot-toggle-pct">{pct}%</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Double Graphique 50% / 50% : Courbe de confection + Ratio Échéance / Travail */}
        <div className="cot-charts-grid">
          {/* Gauche 50% : Courbe visuelle animée des 5 étapes de confection */}
          <section className="cot-spline-card">
            <div className="cot-section-head">
              <div>
                <span className="cot-kicker">
                  <Scissors size={13} /> Courbe de Progression Haute Couture
                </span>
                <h2>
                  {activeOrder
                    ? activeOrder.creation.split("(")[0].trim()
                    : "Parcours de confection de votre silhouette"}
                </h2>
              </div>
              <span className="cot-pct-pill">{activeOrderPct}% complété</span>
            </div>

            <div className="cot-spline-wrap">
              <svg viewBox="0 0 660 165" className="cot-spline-svg" role="img" aria-label="Courbe d'avancement des étapes couture">
                <defs>
                  <linearGradient id="cotAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#b85d38" stopOpacity="0.26" />
                    <stop offset="100%" stopColor="#b85d38" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {/* Lignes repères horizontales */}
                {[35, 75, 115].map((y) => (
                  <line
                    key={y}
                    x1="28"
                    y1={y}
                    x2="632"
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity="0.08"
                    strokeDasharray="4 6"
                  />
                ))}

                {/* Aire douce + courbe de fond */}
                <path d={areaPath} fill="url(#cotAreaGrad)" />
                <path
                  d={splinePath}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.14"
                  strokeWidth="3"
                  strokeLinecap="round"
                />

                {/* Courbe active dessinée par GSAP */}
                <path
                  className="cot-spline-active"
                  d={splinePath}
                  fill="none"
                  stroke="#b85d38"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />

                {/* Jalons des 5 étapes */}
                {stageNodes.map((n, idx) => {
                  const reached = idx <= activeStageIndex
                  const current = idx === activeStageIndex
                  return (
                    <g key={n.step} className="cot-stage-dot">
                      {current && (
                        <circle cx={n.x} cy={n.y} r="13" fill="#b85d38" fillOpacity="0.18" />
                      )}
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={current ? 7 : 5.5}
                        fill={reached ? "#b85d38" : "var(--cot-card)"}
                        stroke="#b85d38"
                        strokeWidth="2.5"
                      />
                      <text
                        x={n.x}
                        y="156"
                        textAnchor="middle"
                        className={`cot-stage-label ${reached ? "is-reached" : ""}`}
                      >
                        {STEP_LABEL[n.step]}
                      </text>
                    </g>
                  )
                })}
              </svg>
            </div>
          </section>

          {/* Droite 50% : Ratio Date d'échéance vs Évolution du travail */}
          <section className="cot-spline-card cot-ratio-card">
            <div className="cot-section-head">
              <div>
                <span className="cot-kicker">
                  <Activity size={13} /> Cadence &amp; Échéance Atelier
                </span>
                <h2>Ratio Échéance vs Évolution du travail</h2>
              </div>
              <span className={`cot-pct-pill is-tone-${deadlineAnalysis.tone}`}>
                Ratio {deadlineAnalysis.paceRatio}%
              </span>
            </div>

            <div className="cot-spline-wrap">
              <svg
                viewBox="0 0 560 165"
                className="cot-spline-svg cot-ratio-svg"
                role="img"
                aria-label="Analyse du ratio entre la date d'échéance et l'évolution du travail"
              >
                <defs>
                  <linearGradient id="cotRatioGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor={deadlineAnalysis.tone === "ahead" ? "#2e7d5b" : deadlineAnalysis.tone === "watch" ? "#d97706" : "#b85d38"}
                      stopOpacity="0.24"
                    />
                    <stop offset="100%" stopColor="#b85d38" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {[22, 58, 95, 132].map((y) => (
                  <line
                    key={y}
                    x1="42"
                    y1={y}
                    x2="520"
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity="0.08"
                    strokeDasharray="4 6"
                  />
                ))}

                {/* Axe vertical "Aujourd'hui" */}
                <line
                  x1={ratioGeometry.timeX}
                  y1={ratioGeometry.topY}
                  x2={ratioGeometry.timeX}
                  y2={ratioGeometry.baseY}
                  stroke="currentColor"
                  strokeOpacity="0.22"
                  strokeDasharray="3 4"
                />

                {/* Courbe cible (rythme idéal jusqu'à l'échéance) */}
                <path
                  d={ratioGeometry.targetPath}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.28"
                  strokeWidth="2.4"
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                />

                {/* Aire + courbe réelle d'évolution du travail */}
                <path d={ratioGeometry.workArea} fill="url(#cotRatioGrad)" />
                <path
                  className="cot-ratio-work-path"
                  d={ratioGeometry.workPath}
                  fill="none"
                  stroke={
                    deadlineAnalysis.tone === "ahead"
                      ? "#2e7d5b"
                      : deadlineAnalysis.tone === "watch"
                        ? "#d97706"
                        : "#b85d38"
                  }
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />

                {/* Point échéance théorique */}
                <g className="cot-ratio-dot">
                  <circle
                    cx={ratioGeometry.timeX}
                    cy={ratioGeometry.timeY}
                    r="5"
                    fill="var(--cot-card)"
                    stroke="var(--cot-muted)"
                    strokeWidth="2.2"
                  />
                </g>

                {/* Point avancement réel du travail */}
                <g className="cot-ratio-dot">
                  <circle
                    cx={ratioGeometry.timeX}
                    cy={ratioGeometry.workY}
                    r="12"
                    fill={
                      deadlineAnalysis.tone === "ahead"
                        ? "#2e7d5b"
                        : deadlineAnalysis.tone === "watch"
                          ? "#d97706"
                          : "#b85d38"
                    }
                    fillOpacity="0.18"
                  />
                  <circle
                    cx={ratioGeometry.timeX}
                    cy={ratioGeometry.workY}
                    r="6.5"
                    fill={
                      deadlineAnalysis.tone === "ahead"
                        ? "#2e7d5b"
                        : deadlineAnalysis.tone === "watch"
                          ? "#d97706"
                          : "#b85d38"
                    }
                    stroke="var(--cot-card)"
                    strokeWidth="2.2"
                  />
                </g>

                {/* Jalons d'axes (anti-chevauchement aux extrémités 0% et 100%) */}
                {ratioGeometry.timeX > 115 && (
                  <text x="42" y="154" textAnchor="start" className="cot-stage-label">
                    Début
                  </text>
                )}
                <text
                  x={ratioGeometry.timeX <= 115 ? 42 : ratioGeometry.timeX >= 415 ? 520 : ratioGeometry.timeX}
                  y="154"
                  textAnchor={ratioGeometry.timeX <= 115 ? "start" : ratioGeometry.timeX >= 415 ? "end" : "middle"}
                  className="cot-stage-label is-reached"
                >
                  Aujourd&apos;hui ({deadlineAnalysis.timeElapsedPct}%)
                </text>
                {ratioGeometry.timeX < 415 && (
                  <text x="520" y="154" textAnchor="end" className="cot-stage-label">
                    {activeOrder
                      ? `Échéance (${deadlineAnalysis.remainingDays >= 0 ? `J-${deadlineAnalysis.remainingDays}` : "Passée"})`
                      : "Échéance"}
                  </text>
                )}
              </svg>
            </div>

            <div className="cot-ratio-legend">
              <div className="cot-ratio-stat">
                <i className={`cot-ratio-swatch is-tone-${deadlineAnalysis.tone}`} />
                <span>
                  Travail : <strong>{deadlineAnalysis.workPct}%</strong>
                </span>
              </div>
              <div className="cot-ratio-stat">
                <i className="cot-ratio-swatch is-target" />
                <span>
                  Temps écoulé : <strong>{deadlineAnalysis.timeElapsedPct}%</strong>
                </span>
              </div>
              <span className={`cot-ratio-verdict is-tone-${deadlineAnalysis.tone}`}>
                {deadlineAnalysis.statusLabel}
              </span>
            </div>
          </section>
        </div>

        {/* Cartes détaillées de progression de ses commandes */}
        <section className="cot-section">
          <div className="cot-section-head">
            <div>
              <span className="cot-kicker">
                <Gem size={13} /> Mes Commandes Sur-Mesure
              </span>
              <h2>Suivi détaillé de chaque création</h2>
            </div>
            <button
              type="button"
              className="cot-cta-pill"
              onClick={() => leaveWithGsap("/catalog")}
            >
              Explorer le Catalogue
            </button>
          </div>

          {myOrders.length === 0 ? (
            <div className="cot-empty-card">
              <Scissors size={26} />
              <h3>Aucune commande en confection pour le moment</h3>
              <p>
                Dès que vous validez une commande ou un modèle sur-mesure, sa courbe de progression,
                son avancement étape par étape et sa date de livraison s&apos;affichent ici.
              </p>
              <button
                type="button"
                className="cot-cta-dark"
                onClick={() => leaveWithGsap("/catalog")}
              >
                Découvrir nos créations
              </button>
            </div>
          ) : (
            <div className="cot-orders-grid">
              {myOrders.map((o) => {
                const pct = getOrderProgressPct(o)
                const stepIdx = o.status === "LIVREE" ? STEPS.length : STEPS.indexOf(o.step)
                const radius = 28
                const circ = 2 * Math.PI * radius
                const offset = circ * (1 - pct / 100)
                const remaining = daysUntil(o.dueDate)
                const paidPct = o.total > 0 ? Math.min(100, Math.round((o.deposit / o.total) * 100)) : 0

                return (
                  <article
                    key={o.id}
                    className={`cot-order-card ${activeOrder?.id === o.id ? "is-selected" : ""}`}
                    onClick={() => setSelectedOrderId(o.id)}
                  >
                    <div className="cot-order-top">
                      <div className="cot-order-identity">
                        {o.image && (
                          <img src={o.image} alt={o.creation} className="cot-order-thumb" />
                        )}
                        <div>
                          <span className="cot-order-ref">{o.ref}</span>
                          <h3>{o.creation}</h3>
                          <small>
                            {[o.colorName, o.size].filter(Boolean).join(" · ") || "Sur-Mesure Atelier"}
                          </small>
                        </div>
                      </div>

                      <div className="cot-ring-wrap" title={`${pct}% achevé`}>
                        <svg width="68" height="68" viewBox="0 0 68 68">
                          <circle
                            cx="34"
                            cy="34"
                            r={radius}
                            fill="none"
                            stroke="currentColor"
                            strokeOpacity="0.12"
                            strokeWidth="5"
                          />
                          <circle
                            className="cot-ring-fill"
                            cx="34"
                            cy="34"
                            r={radius}
                            fill="none"
                            stroke="#b85d38"
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeDasharray={circ}
                            strokeDashoffset={offset}
                            data-total={circ}
                            data-offset={offset}
                            transform="rotate(-90 34 34)"
                          />
                        </svg>
                        <span>{pct}%</span>
                      </div>
                    </div>

                    {/* Stepper des 5 étapes couture */}
                    <div className="cot-stepper">
                      {STEPS.map((st, idx) => {
                        const done = idx < stepIdx || o.status === "LIVREE"
                        const current = idx === stepIdx && o.status !== "LIVREE"
                        return (
                          <div
                            key={st}
                            className={`cot-step ${done ? "is-done" : ""} ${current ? "is-current" : ""}`}
                          >
                            <span className="cot-step-dot">
                              {done ? <Check size={10} /> : idx + 1}
                            </span>
                            <small>{STEP_LABEL[st]}</small>
                          </div>
                        )
                      })}
                    </div>

                    <div className="cot-order-foot">
                      {/* Bloc Date de livraison & Marge d'erreur (imprévu) */}
                      <div className={`cot-delivery-box ${(o.delayDays ?? 0) > 0 ? "has-delay" : ""}`}>
                        <div className="cot-delivery-main">
                          <span className="cot-status-badge">{STATUS_LABEL[o.status]}</span>
                          <span className="cot-delivery-date">
                            <CalendarDays size={13} />
                            <strong>
                              Livraison : {fmtDay(o.dueDate, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}
                            </strong>
                            {o.status !== "LIVREE" && remaining >= 0 && (
                              <em>(J-{remaining})</em>
                            )}
                          </span>
                        </div>

                        {(o.delayDays ?? 0) > 0 ? (
                          <div className="cot-delay-banner">
                            <AlertTriangle size={13} />
                            <div>
                              <strong>
                                Marge d&apos;imprévu atelier : +
                                {o.delayDays === 7
                                  ? "1 semaine"
                                  : `${o.delayDays} jour${(o.delayDays ?? 0) > 1 ? "s" : ""}`}
                              </strong>
                              <span>
                                Réception estimée jusqu&apos;au{" "}
                                <strong>
                                  {fmtDay(addDaysIso(o.dueDate, o.delayDays ?? 0), {
                                    day: "numeric",
                                    month: "long",
                                    year: "numeric",
                                  })}
                                </strong>
                                {o.delayReason ? ` · ${o.delayReason}` : ""}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <small className="cot-margin-note">
                            <Clock3 size={11} /> Délai nominal maintenu (marge d&apos;imprévu atelier : 1j à 1 sem. max en cas d&apos;ajustement).
                          </small>
                        )}
                      </div>

                      <div className="cot-pay-bar">
                        <div className="cot-pay-labels">
                          <span>Acompte {euro(o.deposit)} XAF</span>
                          <strong>Total {euro(o.total)} XAF</strong>
                        </div>
                        <div className="cot-pay-track">
                          <span style={{ width: `${paidPct}%` }} />
                        </div>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        {/* Ses séances d'essayage */}
        {myFittings.length > 0 && (
          <section className="cot-section">
            <div className="cot-section-head">
              <div>
                <span className="cot-kicker">
                  <CalendarHeart size={13} /> Mes Séances d&apos;Essayage
                </span>
                <h2>Rendez-vous programmés à l&apos;atelier</h2>
              </div>
            </div>

            <div className="cot-fittings-grid">
              {myFittings.map((f) => (
                <article key={f.id} className="cot-fitting-card">
                  <div className="cot-fitting-head">
                    <span className="cot-fitting-time">
                      <Clock3 size={13} /> {fmtDay(f.date, { weekday: "short", day: "numeric", month: "long" })} · {f.time}
                    </span>
                    <span className={`cot-fit-badge is-${f.status.toLowerCase()}`}>
                      {FITTING_STATUS_LABEL[f.status]}
                    </span>
                  </div>
                  <p className="cot-fitting-type">{f.type}</p>
                  <div className="cot-fitting-loc">
                    <MapPin size={13} /> {f.salon} · {f.stylist}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>

      <UserProfilePopup
        open={profileOpen}
        user={user}
        anchorRef={userPillRef}
        onClose={() => setProfileOpen(false)}
        onUserUpdated={onUserUpdated}
      />
    </div>
  )
}
