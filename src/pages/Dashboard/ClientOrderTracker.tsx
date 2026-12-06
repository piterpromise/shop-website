import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import gsap from "gsap"
import {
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
  const exitingRef = useRef(false)

  useEffect(() => {
    setLiveData(data)
  }, [data])

  const syncFromAtelier = useCallback(async () => {
    setSyncing(true)
    try {
      const fresh = await fetchDashboardFromDb()
      if (fresh) setLiveData(fresh)
    } catch {
      /* ignore transient */
    } finally {
      setSyncing(false)
    }
  }, [])

  // Synchronisation temps réel toutes les 8s avec le Dashboard Couturière/Admin
  useEffect(() => {
    void syncFromAtelier()
    const timer = window.setInterval(() => {
      void syncFromAtelier()
    }, 8000)
    const onStorage = () => void syncFromAtelier()
    window.addEventListener("storage", onStorage)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener("storage", onStorage)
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

  const avgProgress = useMemo(() => {
    if (myOrders.length === 0) return myFittings.length > 0 ? 20 : 0
    const sum = myOrders.reduce((acc, o) => acc + getOrderProgressPct(o), 0)
    return Math.round(sum / myOrders.length)
  }, [myOrders, myFittings.length])

  const nextFitting = myFittings.find((f) => f.status !== "ANNULE") ?? null

  // Courbe SVG d'avancement sur les 5 étapes couture
  const activeStageIndex = useMemo(() => {
    if (myOrders.length === 0) return myFittings.length > 0 ? 0 : -1
    const maxIdx = Math.max(
      ...myOrders.map((o) => (o.status === "LIVREE" ? 4 : Math.max(0, STEPS.indexOf(o.step))))
    )
    return maxIdx
  }, [myOrders, myFittings.length])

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

  // Chorégraphie GSAP d'entrée (rapide, fluide, 100% GPU)
  useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { force3D: true, overwrite: "auto" } })
      const pathEl = el.querySelector<SVGPathElement>(".cot-spline-active")
      if (pathEl) {
        try {
          const len = pathEl.getTotalLength()
          const targetOffset =
            activeStageIndex < 0
              ? len
              : len * (1 - Math.min(1, (activeStageIndex + 1) / STEPS.length))
          gsap.set(pathEl, { strokeDasharray: len, strokeDashoffset: len })
          tl.to(
            pathEl,
            { strokeDashoffset: targetOffset, duration: 0.72, ease: "power3.out" },
            0.18
          )
        } catch {
          /* ignore */
        }
      }

      tl.fromTo(
        ".cot-header",
        { y: -14, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.28, ease: "power3.out", clearProps: "transform,opacity" },
        0
      )
        .fromTo(
          ".cot-hero-card",
          { y: 18, scale: 0.98, opacity: 0 },
          { y: 0, scale: 1, opacity: 1, duration: 0.34, ease: "power3.out", clearProps: "transform,opacity" },
          0.05
        )
        .fromTo(
          ".cot-kpi",
          { y: 14, scale: 0.96, opacity: 0 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.28,
            stagger: 0.04,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
          0.1
        )
        .fromTo(
          ".cot-spline-card",
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.34, ease: "power3.out", clearProps: "transform,opacity" },
          0.14
        )
        .fromTo(
          ".cot-stage-dot",
          { scale: 0, opacity: 0, transformOrigin: "center center" },
          {
            scale: 1,
            opacity: 1,
            duration: 0.26,
            stagger: 0.045,
            ease: "back.out(1.8)",
            clearProps: "transform,opacity",
          },
          0.26
        )
        .fromTo(
          ".cot-order-card, .cot-fitting-card",
          { y: 18, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.32,
            stagger: 0.05,
            ease: "power3.out",
            clearProps: "transform,opacity",
          },
          0.22
        )

      // Animation des jauges circulaires SVG sur chaque commande
      el.querySelectorAll<SVGCircleElement>(".cot-ring-fill").forEach((circle) => {
        const target = Number(circle.dataset.offset ?? 0)
        const total = Number(circle.dataset.total ?? 176)
        gsap.fromTo(
          circle,
          { strokeDashoffset: total },
          { strokeDashoffset: target, duration: 0.65, delay: 0.28, ease: "power3.out" }
        )
      })
    }, rootRef)

    return () => ctx.revert()
  }, [activeStageIndex, myOrders.length, myFittings.length])

  // Chorégraphie GSAP de sortie avant navigation
  const leaveWithGsap = (to: string) => {
    if (exitingRef.current) return
    exitingRef.current = true
    const el = rootRef.current
    if (!el) {
      navigate(to)
      return
    }
    gsap.to(el, {
      opacity: 0,
      y: -14,
      duration: 0.24,
      ease: "power2.in",
      onComplete: () => navigate(to),
    })
  }

  const initials = (user.fullName || "MI")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()

  return (
    <div ref={rootRef} className={`cot-root ${theme === "dark" ? "is-dark" : ""}`}>
      <div className="cot-shell">
        {/* Barre supérieure dédiée Cliente */}
        <header className="cot-header">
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

        {/* Courbe visuelle animée des 5 étapes de confection */}
        <section className="cot-spline-card">
          <div className="cot-section-head">
            <div>
              <span className="cot-kicker">
                <Scissors size={13} /> Courbe de Progression Haute Couture
              </span>
              <h2>Parcours de confection de votre silhouette</h2>
            </div>
            <span className="cot-pct-pill">{avgProgress}% complété</span>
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
                  <article key={o.id} className="cot-order-card">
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
                          <span>Acompte {euro(o.deposit)} €</span>
                          <strong>Total {euro(o.total)} €</strong>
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
