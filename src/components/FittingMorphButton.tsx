import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useNavigate } from "react-router-dom"
import gsap from "gsap"
import { AUTH_SESSION_EVENT, getAuthUser, getClientAuthUser, isStaffUser, roleLabelFr, type AuthUser } from "@/lib/authSession"
import { openVisitorWelcomeModal } from "@/components/VisitorWelcomeModal"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
  faCalendarDays,
  faCheck,
  faChevronDown,
  faChevronLeft,
  faChevronRight,
  faCircleCheck,
  faCircleExclamation,
  faClock,
  faCrown,
  faEnvelope,
  faGem,
  faPenFancy,
  faPhone,
  faRulerCombined,
  faScissors,
  faUser,
  faWandMagicSparkles,
  faXmark,
} from "@fortawesome/free-solid-svg-icons"
import { isoDay, loadData, saveData, uid, type Fitting, type Message } from "@/pages/Dashboard/store"
import { syncCollectionToDb } from "@/pages/Dashboard/data/repository"
import "./FittingMorphButton.css"

const FITTING_OPTIONS = [
  { id: "mariee", label: "Mariée & Nuptial", sub: "Robe nuptiale & voile", icon: faCrown },
  { id: "gala", label: "Gala & Prestige", sub: "Soirée & cérémonie", icon: faGem },
  { id: "surmesure", label: "Sur-Mesure Atelier", sub: "Création originale", icon: faScissors },
  { id: "retouche", label: "Retouche & Coupe", sub: "Ajustement précis", icon: faRulerCombined },
] as const

const TIME_SLOTS = ["10:00", "11:30", "14:00", "15:30", "17:00", "18:30"] as const
const WEEKDAYS = ["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"]
const MONTHS_FR = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
]

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Formate strictement en chiffres camerounais : 6XX XX XX XX (sans aucune lettre) */
function formatCameroonLocalPhone(raw: string): string {
  let digits = raw.replace(/\D/g, "")
  if (digits.startsWith("237") && digits.length > 9) {
    digits = digits.slice(3)
  }
  digits = digits.slice(0, 9)
  const parts: string[] = []
  if (digits.length > 0) parts.push(digits.slice(0, 1))
  if (digits.length > 1) parts.push(digits.slice(1, 3))
  if (digits.length > 3) parts.push(digits.slice(3, 5))
  if (digits.length > 5) parts.push(digits.slice(5, 7))
  if (digits.length > 7) parts.push(digits.slice(7, 9))
  return parts.join(" ")
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number)
  return new Date(y || 2026, (m || 1) - 1, d || 1)
}

function formatReadableDate(iso: string): string {
  const d = parseIsoDate(iso)
  if (Number.isNaN(d.getTime())) return iso
  const formatted = d.toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  })
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

interface FittingMorphButtonProps {
  buttonLabel?: string
}

export default function FittingMorphButton({
  buttonLabel = "Prendre Rendez-vous d'Essayage",
}: FittingMorphButtonProps) {
  const navigate = useNavigate()
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getAuthUser())
  const isStaff = isStaffUser(authUser)
  const [phase, setPhase] = useState<"button" | "form" | "success">("button")
  const [client, setClient] = useState(() => getClientAuthUser()?.fullName ?? "")
  const [email, setEmail] = useState(() => getClientAuthUser()?.email ?? "")
  const [emailTouched, setEmailTouched] = useState(false)
  const [phoneLocal, setPhoneLocal] = useState(() =>
    formatCameroonLocalPhone(getClientAuthUser()?.phone ?? "")
  )

  useEffect(() => {
    const syncAuth = () => {
      const u = getAuthUser()
      setAuthUser(u)
      if (u && !isStaffUser(u)) {
        setClient(u.fullName)
        setEmail(u.email)
        setPhoneLocal(formatCameroonLocalPhone(u.phone))
      } else {
        setClient("")
        setEmail("")
        setPhoneLocal("")
      }
    }
    window.addEventListener(AUTH_SESSION_EVENT, syncAuth)
    return () => window.removeEventListener(AUTH_SESSION_EVENT, syncAuth)
  }, [])
  const [phoneTouched, setPhoneTouched] = useState(false)
  const [fittingType, setFittingType] = useState<string>(FITTING_OPTIONS[0].label)
  const [date, setDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 3)
    return isoDay(d)
  })
  const [time, setTime] = useState<string>("14:00")
  const [notes, setNotes] = useState("")
  const [formError, setFormError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  // Custom calendar popover state
  const [calOpen, setCalOpen] = useState(false)
  const [viewMonth, setViewMonth] = useState(() => {
    const d = parseIsoDate(date)
    return { year: d.getFullYear(), month: d.getMonth() }
  })
  const [calCoords, setCalCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 300,
  })

  const buttonRef = useRef<HTMLButtonElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)
  const dateTriggerRef = useRef<HTMLButtonElement>(null)
  const calPopoverRef = useRef<HTMLDivElement>(null)
  const pillMetricsRef = useRef<{ width: number; height: number } | null>(null)
  const isAnimatingRef = useRef(false)

  const todayIso = useMemo(() => isoDay(new Date()), [])
  const phoneDigits = phoneLocal.replace(/\D/g, "")
  const isPhoneValid = phoneDigits.length === 9
  const isEmailValid = EMAIL_REGEX.test(email.trim())

  const calendarDays = useMemo(() => {
    const { year, month } = viewMonth
    const firstOfMonth = new Date(year, month, 1)
    const startOffset = (firstOfMonth.getDay() + 6) % 7
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const cells: { iso: string; day: number; inMonth: boolean; disabled: boolean }[] = []

    for (let i = 0; i < startOffset; i++) {
      const prevDate = new Date(year, month, -startOffset + i + 1)
      const iso = isoDay(prevDate)
      cells.push({ iso, day: prevDate.getDate(), inMonth: false, disabled: true })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const curr = new Date(year, month, d)
      const iso = isoDay(curr)
      cells.push({ iso, day: d, inMonth: true, disabled: iso < todayIso })
    }
    const trailing = (7 - (cells.length % 7)) % 7
    for (let i = 1; i <= trailing; i++) {
      const nextDate = new Date(year, month + 1, i)
      const iso = isoDay(nextDate)
      cells.push({ iso, day: nextDate.getDate(), inMonth: false, disabled: true })
    }
    return cells
  }, [viewMonth, todayIso])

  const updateCalendarPosition = () => {
    if (!dateTriggerRef.current) return
    const rect = dateTriggerRef.current.getBoundingClientRect()
    const popWidth = Math.min(Math.max(rect.width, 304), window.innerWidth - 24)
    const spaceBelow = window.innerHeight - rect.bottom
    const popHeight = 326
    const top =
      spaceBelow < popHeight && rect.top > popHeight
        ? Math.max(12, rect.top - popHeight - 8)
        : Math.min(window.innerHeight - popHeight - 12, rect.bottom + 8)
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - popWidth - 12)
    setCalCoords({ top, left, width: popWidth })
  }

  useEffect(() => {
    if (!calOpen) return
    updateCalendarPosition()
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        calPopoverRef.current?.contains(target) ||
        dateTriggerRef.current?.contains(target)
      ) {
        return
      }
      setCalOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCalOpen(false)
    }
    window.addEventListener("mousedown", onOutside)
    window.addEventListener("keydown", onKey)
    window.addEventListener("resize", updateCalendarPosition, { passive: true })
    window.addEventListener("scroll", updateCalendarPosition, { passive: true, capture: true })
    return () => {
      window.removeEventListener("mousedown", onOutside)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("resize", updateCalendarPosition)
      window.removeEventListener("scroll", updateCalendarPosition, true)
    }
  }, [calOpen])

  useLayoutEffect(() => {
    if (!calOpen || !calPopoverRef.current) return
    gsap.fromTo(
      calPopoverRef.current,
      { opacity: 0, y: -8, scale: 0.97 },
      { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: "power3.out", clearProps: "transform" }
    )
  }, [calOpen])

  const handleOpen = () => {
    if (isAnimatingRef.current || phase !== "button") return
    const currentAuth = getAuthUser()
    if (!currentAuth) {
      openVisitorWelcomeModal({ reason: "fitting", next: typeof window !== "undefined" ? window.location.pathname : "/catalog" })
      return
    }
    if (isStaffUser(currentAuth)) return
    if (!client && currentAuth.fullName) setClient(currentAuth.fullName)
    if (!email && currentAuth.email) setEmail(currentAuth.email)
    if (!phoneLocal && currentAuth.phone) setPhoneLocal(formatCameroonLocalPhone(currentAuth.phone))
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      pillMetricsRef.current = { width: rect.width, height: rect.height }
    }
    setFormError("")
    setPhase("form")
  }

  useLayoutEffect(() => {
    if (phase !== "form" || !shellRef.current) return
    const shell = shellRef.current
    const from = pillMetricsRef.current ?? { width: 320, height: 56 }

    isAnimatingRef.current = true
    gsap.killTweensOf(shell)

    gsap.set(shell, { clearProps: "width,height,borderRadius,overflow" })
    const targetRect = shell.getBoundingClientRect()
    const revealItems = shell.querySelectorAll("[data-morph-item]")

    gsap.set(revealItems, { opacity: 0, y: 14 })
    gsap.set(shell, {
      width: from.width,
      height: from.height,
      borderRadius: 999,
      overflow: "hidden",
    })

    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(shell, { clearProps: "width,height,overflow,transform" })
        isAnimatingRef.current = false
      },
    })

    tl.to(shell, {
      width: targetRect.width,
      height: targetRect.height,
      borderRadius: 26,
      duration: 0.56,
      ease: "power3.inOut",
    }).to(
      revealItems,
      {
        opacity: 1,
        y: 0,
        duration: 0.36,
        stagger: 0.04,
        ease: "power3.out",
        clearProps: "transform,opacity",
      },
      0.2
    )

    return () => {
      tl.kill()
    }
  }, [phase])

  const handleClose = () => {
    setCalOpen(false)
    if (isAnimatingRef.current) return
    const shell = shellRef.current
    if (!shell) {
      setPhase("button")
      return
    }

    isAnimatingRef.current = true
    const rect = shell.getBoundingClientRect()
    const targetPill = pillMetricsRef.current ?? { width: 310, height: 56 }
    const revealItems = shell.querySelectorAll("[data-morph-item]")

    gsap.set(shell, {
      width: rect.width,
      height: rect.height,
      overflow: "hidden",
    })

    const tl = gsap.timeline({
      onComplete: () => {
        isAnimatingRef.current = false
        setPhase("button")
      },
    })

    tl.to(revealItems, {
      opacity: 0,
      y: -8,
      duration: 0.18,
      stagger: 0.015,
      ease: "power2.in",
    }).to(
      shell,
      {
        width: targetPill.width,
        height: targetPill.height,
        borderRadius: 999,
        duration: 0.42,
        ease: "power3.inOut",
      },
      0.12
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting || isStaff) return

    setEmailTouched(true)
    setPhoneTouched(true)

    if (!client.trim()) {
      setFormError("Veuillez renseigner votre nom complet.")
      return
    }
    if (!isEmailValid) {
      setFormError("Veuillez saisir une adresse e-mail valide (ex. nom@domaine.com).")
      return
    }
    if (!isPhoneValid) {
      setFormError("Veuillez saisir un numéro camerounais à 9 chiffres (ex. 6 90 12 34 56).")
      return
    }

    setFormError("")
    setSubmitting(true)
    setCalOpen(false)

    const fullPhone = `+237 ${phoneLocal}`
    const readableDate = formatReadableDate(date)
    const current = loadData()

    // 1. Enregistrement dans PostgreSQL -> fittings (Dashboard Essayages)
    const newFitting: Fitting = {
      id: uid("rdv"),
      client: client.trim(),
      phone: fullPhone,
      type: notes.trim() ? `${fittingType} — ${notes.trim()}` : fittingType,
      date,
      time,
      salon: "Atelier Principal",
      stylist: "Maître Modéliste",
      status: "EN_ATTENTE",
    }

    // 2. Envoi dans le Dashboard -> Messages / Conciergerie avec toutes les infos
    const newMessage: Message = {
      id: uid("msg"),
      name: client.trim(),
      email: email.trim(),
      subject: `Demande d'essayage · ${fittingType}`,
      body: [
        `Nouvelle réservation d'essayage enregistrée depuis le Catalogue :`,
        `• Cliente : ${client.trim()}`,
        `• E-mail : ${email.trim()}`,
        `• Téléphone / WhatsApp : ${fullPhone}`,
        `• Type d'essayage : ${fittingType}`,
        `• Date souhaitée : ${readableDate}`,
        `• Créneau horaire : ${time}`,
        `• Notes : ${notes.trim() || "Aucune note particulière"}`,
      ].join("\n"),
      date: isoDay(new Date()),
      read: false,
      replied: false,
    }

    const nextFittings = [newFitting, ...current.fittings]
    const nextMessages = [newMessage, ...current.messages]
    saveData({ ...current, fittings: nextFittings, messages: nextMessages })

    await Promise.all([
      syncCollectionToDb("fittings", nextFittings),
      syncCollectionToDb("messages", nextMessages),
      fetch("/api/site/send-fitting-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client: client.trim(),
          email: email.trim(),
          phone: fullPhone,
          fittingType,
          date,
          readableDate,
          time,
          notes: notes.trim(),
          adminEmail: current.profile.email || "maisonincandescence@gmail.com",
        }),
      }).catch(() => undefined),
    ])

    setSubmitting(false)
    setPhase("success")
  }

  const isLightTheme =
    typeof document !== "undefined" &&
    document.querySelector(".catalog-page")?.getAttribute("data-theme") === "light"

  if (phase === "button") {
    return (
      <div className="fmb-root">
        <button
          ref={buttonRef}
          type="button"
          className="catalog-bespoke-btn fmb-trigger-btn"
          onClick={handleOpen}
          disabled={isStaff}
          style={isStaff ? { opacity: 0.65, cursor: "not-allowed" } : undefined}
          title={
            isStaff
              ? `Mode Visite (${authUser ? roleLabelFr(authUser.role) : "Atelier"}) — Réservé aux clientes`
              : undefined
          }
        >
          <FontAwesomeIcon icon={faCalendarDays} />
          <span>
            {isStaff
              ? `Mode Visite (${authUser ? roleLabelFr(authUser.role) : "Atelier"}) — Essayage réservé aux clientes`
              : buttonLabel}
          </span>
        </button>
      </div>
    )
  }

  return (
    <div className="fmb-root">
      <div ref={shellRef} className="fmb-shell">
        {phase === "form" ? (
          <form className="fmb-form" onSubmit={handleSubmit} noValidate>
            <header className="fmb-head" data-morph-item>
              <div className="fmb-head-copy">
                <span className="fmb-eyebrow">
                  <FontAwesomeIcon icon={faWandMagicSparkles} /> Réservation d&apos;Essayage · Yaoundé
                </span>
                <h3>Planifier votre séance d&apos;essayage</h3>
              </div>
              <button
                type="button"
                className="fmb-close"
                onClick={handleClose}
                aria-label="Fermer le formulaire d'essayage"
              >
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </header>

            <div className="fmb-grid">
              {/* Nom complet */}
              <div className="fmb-field" data-morph-item>
                <div className="input-effect fmb-input-wrap">
                  <span className="fmb-inside-ico" aria-hidden="true">
                    <FontAwesomeIcon icon={faUser} />
                  </span>
                  <input
                    type="text"
                    required
                    className={`effect-21 fmb-has-ico ${client ? "has-content" : ""}`}
                    value={client}
                    placeholder=""
                    onChange={(e) => setClient(e.target.value)}
                  />
                  <label>Nom complet *</label>
                  <span className="focus-border">
                    <i />
                  </span>
                </div>
              </div>

              {/* Téléphone Cameroun +237 — chiffres uniquement */}
              <div className="fmb-field" data-morph-item>
                <div className="input-effect fmb-input-wrap fmb-phone-wrap">
                  <span className="fmb-phone-prefix" aria-hidden="true">
                    <FontAwesomeIcon icon={faPhone} className="fmb-phone-prefix-ico" />
                    <span>+237</span>
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    className={`effect-21 fmb-phone-input ${phoneLocal ? "has-content" : ""} ${
                      phoneTouched && !isPhoneValid ? "is-invalid" : ""
                    }`}
                    value={phoneLocal}
                    placeholder=""
                    onKeyDown={(e) => {
                      if (e.ctrlKey || e.metaKey || e.altKey) return
                      const allowed = [
                        "Backspace",
                        "Delete",
                        "Tab",
                        "ArrowLeft",
                        "ArrowRight",
                        "Home",
                        "End",
                        "Enter",
                      ]
                      if (!allowed.includes(e.key) && !/^\d$/.test(e.key)) {
                        e.preventDefault()
                      }
                    }}
                    onChange={(e) => setPhoneLocal(formatCameroonLocalPhone(e.target.value))}
                    onBlur={() => setPhoneTouched(true)}
                  />
                  <label>Téléphone / WhatsApp *</label>
                  {phoneLocal && (
                    <span
                      className={`fmb-status-ico ${isPhoneValid ? "is-valid" : "is-error"}`}
                      aria-hidden="true"
                    >
                      <FontAwesomeIcon icon={isPhoneValid ? faCircleCheck : faCircleExclamation} />
                    </span>
                  )}
                  <span className="focus-border">
                    <i />
                  </span>
                </div>
              </div>

              {/* Adresse e-mail avec vérificateur en direct */}
              <div className="fmb-field fmb-span-2" data-morph-item>
                <div className="input-effect fmb-input-wrap">
                  <span className="fmb-inside-ico" aria-hidden="true">
                    <FontAwesomeIcon icon={faEnvelope} />
                  </span>
                  <input
                    type="email"
                    required
                    className={`effect-21 fmb-has-ico fmb-has-status ${email ? "has-content" : ""} ${
                      emailTouched && !isEmailValid ? "is-invalid" : ""
                    }`}
                    value={email}
                    placeholder=""
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={() => setEmailTouched(true)}
                  />
                  <label>Adresse e-mail *</label>
                  {email.trim().length > 0 && (
                    <span
                      className={`fmb-status-ico ${isEmailValid ? "is-valid" : "is-error"}`}
                      aria-hidden="true"
                    >
                      <FontAwesomeIcon icon={isEmailValid ? faCircleCheck : faCircleExclamation} />
                    </span>
                  )}
                  <span className="focus-border">
                    <i />
                  </span>
                </div>
              </div>

              {/* Type d'essayage */}
              <div className="fmb-field fmb-field-select" data-morph-item>
                <span className="fmb-select-label">
                  <FontAwesomeIcon icon={faScissors} /> Type d&apos;essayage
                </span>
                <div className="fmb-service-grid">
                  {FITTING_OPTIONS.map((opt) => {
                    const active = fittingType === opt.label
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`fmb-service-card ${active ? "is-active" : ""}`}
                        onClick={() => setFittingType(opt.label)}
                      >
                        <span className="fmb-service-ico" aria-hidden="true">
                          <FontAwesomeIcon icon={opt.icon} />
                        </span>
                        <span className="fmb-service-text">
                          <strong>{opt.label}</strong>
                          <small>{opt.sub}</small>
                        </span>
                        <span className="fmb-service-check" aria-hidden="true">
                          <FontAwesomeIcon icon={faCheck} />
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Date souhaitée — Calendrier Couture personnalisé */}
              <div className="fmb-field fmb-field-date" data-morph-item>
                <span className="fmb-select-label">
                  <FontAwesomeIcon icon={faCalendarDays} /> Date souhaitée
                </span>
                <button
                  ref={dateTriggerRef}
                  type="button"
                  className={`fmb-date-trigger ${calOpen ? "is-open" : ""}`}
                  onClick={() => {
                    const d = parseIsoDate(date)
                    setViewMonth({ year: d.getFullYear(), month: d.getMonth() })
                    setCalOpen((o) => !o)
                  }}
                >
                  <span className="fmb-date-trigger-ico" aria-hidden="true">
                    <FontAwesomeIcon icon={faCalendarDays} />
                  </span>
                  <span className="fmb-date-trigger-val">{formatReadableDate(date)}</span>
                  <span className="fmb-date-trigger-caret" aria-hidden="true">
                    <FontAwesomeIcon icon={faChevronDown} />
                  </span>
                </button>
              </div>

              {/* Créneau horaire */}
              <div className="fmb-field fmb-field-time" data-morph-item>
                <span className="fmb-select-label">
                  <FontAwesomeIcon icon={faClock} /> Créneau horaire
                </span>
                <div className="fmb-time-grid">
                  {TIME_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      className={`fmb-time-pill ${time === slot ? "is-active" : ""}`}
                      onClick={() => setTime(slot)}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notes — Textarea agrandi avec label & icône centrés */}
              <div className="fmb-field fmb-span-2 fmb-field-textarea" data-morph-item>
                <div className="input-effect fmb-input-wrap fmb-textarea-wrap">
                  <span className="fmb-inside-ico fmb-textarea-ico" aria-hidden="true">
                    <FontAwesomeIcon icon={faPenFancy} />
                  </span>
                  <textarea
                    rows={4}
                    className={`effect-21 fmb-has-ico fmb-textarea ${notes ? "has-content" : ""}`}
                    value={notes}
                    placeholder=""
                    onChange={(e) => setNotes(e.target.value)}
                  />
                  <label>Notes ou souhaits</label>
                  <span className="focus-border">
                    <i />
                  </span>
                </div>
              </div>
            </div>

            {formError && (
              <div className="fmb-error-banner" role="alert" data-morph-item>
                <FontAwesomeIcon icon={faCircleExclamation} />
                <span>{formError}</span>
              </div>
            )}

            <footer className="fmb-foot" data-morph-item>
              <button type="button" className="fmb-btn-cancel" onClick={handleClose}>
                Annuler
              </button>
              <button type="submit" className="fmb-btn-submit" disabled={submitting}>
                <FontAwesomeIcon icon={faCheck} />
                <span>{submitting ? "Enregistrement…" : "Confirmer l'Essayage"}</span>
              </button>
            </footer>
          </form>
        ) : (
          <div className="fmb-success" data-morph-item>
            <div className="fmb-success-badge">
              <FontAwesomeIcon icon={faCheck} />
            </div>
            <h3>Demande d&apos;essayage confirmée</h3>
            <p>
              Merci <strong>{client}</strong>. Votre séance du{" "}
              <strong>{formatReadableDate(date)}</strong> à <strong>{time}</strong> est enregistrée
              en base et transmise à l&apos;atelier. Un récapitulatif complet a été envoyé à{" "}
              <strong>{email}</strong> ainsi qu&apos;à notre direction.
            </p>
            <button
              type="button"
              className="fmb-btn-cancel"
              onClick={() => {
                setClient("")
                setEmail("")
                setEmailTouched(false)
                setPhoneLocal("")
                setPhoneTouched(false)
                setNotes("")
                setFormError("")
                handleClose()
              }}
            >
              Fermer
            </button>
          </div>
        )}
      </div>

      {/* Calendrier Couture personnalisé en portail */}
      {calOpen &&
        createPortal(
          <div
            ref={calPopoverRef}
            className={`fmb-cal-popover ${isLightTheme ? "is-light" : "is-dark"}`}
            style={{ top: calCoords.top, left: calCoords.left, width: calCoords.width }}
            data-lenis-prevent
            role="dialog"
            aria-label="Choisir une date d'essayage"
          >
            <div className="fmb-cal-head">
              <button
                type="button"
                className="fmb-cal-nav"
                aria-label="Mois précédent"
                onClick={() =>
                  setViewMonth(({ year, month }) =>
                    month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 }
                  )
                }
              >
                <FontAwesomeIcon icon={faChevronLeft} />
              </button>
              <strong className="fmb-cal-month">
                {MONTHS_FR[viewMonth.month]} {viewMonth.year}
              </strong>
              <button
                type="button"
                className="fmb-cal-nav"
                aria-label="Mois suivant"
                onClick={() =>
                  setViewMonth(({ year, month }) =>
                    month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 }
                  )
                }
              >
                <FontAwesomeIcon icon={faChevronRight} />
              </button>
            </div>

            <div className="fmb-cal-weekdays">
              {WEEKDAYS.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>

            <div className="fmb-cal-days">
              {calendarDays.map((cell) => {
                const isSelected = cell.iso === date
                const isToday = cell.iso === todayIso
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={cell.disabled}
                    className={`fmb-cal-day ${!cell.inMonth ? "is-outside" : ""} ${
                      isToday ? "is-today" : ""
                    } ${isSelected ? "is-selected" : ""}`}
                    onClick={() => {
                      setDate(cell.iso)
                      setCalOpen(false)
                    }}
                  >
                    {cell.day}
                  </button>
                )
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
