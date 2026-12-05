import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import gsap from "gsap"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
  faCalendarDays,
  faCheck,
  faChevronDown,
  faChevronLeft,
  faChevronRight,
  faClock,
  faCrown,
  faGem,
  faPenFancy,
  faPhone,
  faRulerCombined,
  faScissors,
  faUser,
  faWandMagicSparkles,
  faXmark,
} from "@fortawesome/free-solid-svg-icons"
import { isoDay, loadData, saveData, uid, type Fitting } from "@/pages/Dashboard/store"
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
  const [phase, setPhase] = useState<"button" | "form" | "success">("button")
  const [client, setClient] = useState("")
  const [phone, setPhone] = useState("")
  const [fittingType, setFittingType] = useState<string>(FITTING_OPTIONS[0].label)
  const [date, setDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 3)
    return isoDay(d)
  })
  const [time, setTime] = useState<string>("14:00")
  const [notes, setNotes] = useState("")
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

  const calendarDays = useMemo(() => {
    const { year, month } = viewMonth
    const firstOfMonth = new Date(year, month, 1)
    const startOffset = (firstOfMonth.getDay() + 6) % 7 // Monday = 0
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
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      pillMetricsRef.current = { width: rect.width, height: rect.height }
    }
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
    if (submitting || !client.trim() || !phone.trim()) return
    setSubmitting(true)
    setCalOpen(false)

    const current = loadData()
    const newFitting: Fitting = {
      id: uid("rdv"),
      client: client.trim(),
      phone: phone.trim(),
      type: notes.trim() ? `${fittingType} — ${notes.trim()}` : fittingType,
      date,
      time,
      salon: "Atelier Principal",
      stylist: "Maître Modéliste",
      status: "EN_ATTENTE",
    }

    const nextFittings = [newFitting, ...current.fittings]
    saveData({ ...current, fittings: nextFittings })
    await syncCollectionToDb("fittings", nextFittings)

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
        >
          <FontAwesomeIcon icon={faCalendarDays} />
          <span>{buttonLabel}</span>
        </button>
      </div>
    )
  }

  return (
    <div className="fmb-root">
      <div ref={shellRef} className="fmb-shell">
        {phase === "form" ? (
          <form className="fmb-form" onSubmit={handleSubmit}>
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
              {/* Nom complet — FontAwesome à l'intérieur du champ */}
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

              {/* Téléphone / WhatsApp — FontAwesome à l'intérieur du champ */}
              <div className="fmb-field" data-morph-item>
                <div className="input-effect fmb-input-wrap">
                  <span className="fmb-inside-ico" aria-hidden="true">
                    <FontAwesomeIcon icon={faPhone} />
                  </span>
                  <input
                    type="tel"
                    required
                    className={`effect-21 fmb-has-ico ${phone ? "has-content" : ""}`}
                    value={phone}
                    placeholder=""
                    onChange={(e) => setPhone(e.target.value)}
                  />
                  <label>Téléphone / WhatsApp *</label>
                  <span className="focus-border">
                    <i />
                  </span>
                </div>
              </div>

              {/* Type d'essayage — Cartes couture personnalisées avec FontAwesome & Poppins */}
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

              {/* Créneau horaire — Grille couture Poppins */}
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

              {/* Notes — FontAwesome à l'intérieur & label court */}
              <div className="fmb-field fmb-span-2 fmb-field-textarea" data-morph-item>
                <div className="input-effect fmb-input-wrap fmb-textarea-wrap">
                  <span className="fmb-inside-ico fmb-inside-ico-top" aria-hidden="true">
                    <FontAwesomeIcon icon={faPenFancy} />
                  </span>
                  <textarea
                    rows={2}
                    className={`effect-21 fmb-has-ico ${notes ? "has-content" : ""}`}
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
            <h3>Demande d&apos;essayage enregistrée</h3>
            <p>
              Merci <strong>{client}</strong>. Votre séance du{" "}
              <strong>{formatReadableDate(date)}</strong> à <strong>{time}</strong> a été
              transmise à l&apos;atelier de Yaoundé. Notre équipe vous confirme le rendez-vous
              très rapidement.
            </p>
            <button
              type="button"
              className="fmb-btn-cancel"
              onClick={() => {
                setClient("")
                setPhone("")
                setNotes("")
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
