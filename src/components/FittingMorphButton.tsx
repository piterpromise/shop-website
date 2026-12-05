import React, { useLayoutEffect, useRef, useState } from "react"
import gsap from "gsap"
import { CalendarHeart, Check, Clock, Phone, Sparkles, User, X } from "lucide-react"
import { isoDay, loadData, saveData, uid, type Fitting } from "@/pages/Dashboard/store"
import { syncCollectionToDb } from "@/pages/Dashboard/data/repository"
import "./FittingMorphButton.css"

const FITTING_TYPES = [
  "Essayage Mariée & Nuptial",
  "Essayage Gala & Prestige",
  "Essayage Sur-Mesure Atelier",
  "Retouche & Ajustement",
]

const TIME_SLOTS = ["10:00", "11:30", "14:00", "15:30", "17:00", "18:30"]

interface FittingMorphButtonProps {
  buttonLabel?: string
}

export default function FittingMorphButton({
  buttonLabel = "Prendre Rendez-vous d'Essayage",
}: FittingMorphButtonProps) {
  const [phase, setPhase] = useState<"button" | "form" | "success">("button")
  const [client, setClient] = useState("")
  const [phone, setPhone] = useState("")
  const [fittingType, setFittingType] = useState(FITTING_TYPES[0])
  const [date, setDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 3)
    return isoDay(d)
  })
  const [time, setTime] = useState("14:00")
  const [notes, setNotes] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const buttonRef = useRef<HTMLButtonElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)
  const pillMetricsRef = useRef<{ width: number; height: number } | null>(null)
  const isAnimatingRef = useRef(false)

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

    // Measure natural expanded form dimensions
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
      borderRadius: 24,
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

  if (phase === "button") {
    return (
      <div className="fmb-root">
        <button
          ref={buttonRef}
          type="button"
          className="catalog-bespoke-btn fmb-trigger-btn"
          onClick={handleOpen}
        >
          <CalendarHeart size={18} />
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
                  <Sparkles size={13} /> Réservation d&apos;Essayage · Sur-Mesure
                </span>
                <h3>Planifier votre séance d&apos;essayage</h3>
              </div>
              <button
                type="button"
                className="fmb-close"
                onClick={handleClose}
                aria-label="Fermer le formulaire d'essayage"
              >
                <X size={17} />
              </button>
            </header>

            <div className="fmb-grid">
              <div className="fmb-field" data-morph-item>
                <span className="fmb-field-ico" aria-hidden="true">
                  <User size={15} />
                </span>
                <div className="input-effect">
                  <input
                    type="text"
                    required
                    className={`effect-21 ${client ? "has-content" : ""}`}
                    value={client}
                    placeholder=""
                    onChange={(e) => setClient(e.target.value)}
                  />
                  <label>Votre nom complet *</label>
                  <span className="focus-border">
                    <i />
                  </span>
                </div>
              </div>

              <div className="fmb-field" data-morph-item>
                <span className="fmb-field-ico" aria-hidden="true">
                  <Phone size={15} />
                </span>
                <div className="input-effect">
                  <input
                    type="tel"
                    required
                    className={`effect-21 ${phone ? "has-content" : ""}`}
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

              <div className="fmb-field fmb-field-select" data-morph-item>
                <span className="fmb-select-label">Type d&apos;essayage</span>
                <div className="fmb-pills">
                  {FITTING_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`fmb-pill ${fittingType === t ? "is-active" : ""}`}
                      onClick={() => setFittingType(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="fmb-field fmb-field-date" data-morph-item>
                <span className="fmb-select-label">Date souhaitée</span>
                <input
                  type="date"
                  required
                  className="fmb-native-date"
                  value={date}
                  min={isoDay(new Date())}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>

              <div className="fmb-field fmb-field-time" data-morph-item>
                <span className="fmb-select-label">
                  <Clock size={12} /> Créneau horaire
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

              <div className="fmb-field fmb-span-2 fmb-field-textarea" data-morph-item>
                <div className="input-effect">
                  <textarea
                    rows={2}
                    className={`effect-21 ${notes ? "has-content" : ""}`}
                    value={notes}
                    placeholder=""
                    onChange={(e) => setNotes(e.target.value)}
                  />
                  <label>Silhouette, étoffe ou souhait particulier (optionnel)</label>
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
                <Check size={16} />
                <span>{submitting ? "Enregistrement…" : "Confirmer l'Essayage"}</span>
              </button>
            </footer>
          </form>
        ) : (
          <div className="fmb-success" data-morph-item>
            <div className="fmb-success-badge">
              <Check size={22} />
            </div>
            <h3>Demande d&apos;essayage enregistrée</h3>
            <p>
              Merci <strong>{client}</strong>. Votre séance du <strong>{date}</strong> à{" "}
              <strong>{time}</strong> a été transmise à l&apos;atelier. Notre équipe vous
              confirme le rendez-vous très rapidement.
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
    </div>
  )
}
