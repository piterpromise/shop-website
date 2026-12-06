import React, { useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import gsap from "gsap"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faStar } from "@fortawesome/free-solid-svg-icons"
import { Check, Lock, MessageSquareHeart, User, X } from "lucide-react"
import { loadData, saveData, uid, type Review } from "@/pages/Dashboard/store"
import { syncCollectionToDb } from "@/pages/Dashboard/data/repository"
import { AUTH_SESSION_EVENT, getAuthUser, getClientAuthUser, isStaffUser, roleLabelFr, type AuthUser } from "@/lib/authSession"
import { openVisitorWelcomeModal } from "@/components/VisitorWelcomeModal"
import "./ProductStarRating.css"

interface ProductStarRatingProps {
  productName: string
  productImage: string
  onSubmitted?: (rating: number) => void
}

function formatHalf(v: number): string {
  return Number.isInteger(v) ? `${v}` : v.toFixed(1).replace(".", ",")
}

export default function ProductStarRating({
  productName,
  productImage,
  onSubmitted,
}: ProductStarRatingProps) {
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getAuthUser())
  const isStaff = isStaffUser(authUser)
  const [hoverRating, setHoverRating] = useState<number | null>(null)
  const [selectedRating, setSelectedRating] = useState<number>(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [draftRating, setDraftRating] = useState<number>(5)
  const [modalHover, setModalHover] = useState<number | null>(null)
  const [clientName, setClientName] = useState(() => getClientAuthUser()?.fullName ?? "")
  const [comment, setComment] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [justSent, setJustSent] = useState<number | null>(null)

  useEffect(() => {
    const syncAuth = () => {
      const u = getAuthUser()
      setAuthUser(u)
      setClientName(u && !isStaffUser(u) ? u.fullName : "")
    }
    window.addEventListener(AUTH_SESSION_EVENT, syncAuth)
    return () => window.removeEventListener(AUTH_SESSION_EVENT, syncAuth)
  }, [])

  const modalCardRef = useRef<HTMLFormElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const displayRating = hoverRating ?? selectedRating

  useLayoutEffect(() => {
    if (!modalOpen || !modalCardRef.current) return
    gsap.fromTo(
      modalCardRef.current,
      { opacity: 0, y: 18, scale: 0.95 },
      { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: "power3.out", clearProps: "transform,opacity" }
    )
    const id = window.setTimeout(() => textareaRef.current?.focus(), 80)
    return () => window.clearTimeout(id)
  }, [modalOpen])

  useEffect(() => {
    if (!modalOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        setModalOpen(false)
      }
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [modalOpen])

  const computeHalfFromEvent = (e: React.MouseEvent<HTMLButtonElement>, starIndex: number): number => {
    const rect = e.currentTarget.getBoundingClientRect()
    const isLeftHalf = e.clientX - rect.left < rect.width / 2
    return isLeftHalf ? starIndex + 0.5 : starIndex + 1
  }

  const handleStarClick = (rating: number) => {
    const currentAuth = getAuthUser()
    if (!currentAuth) {
      openVisitorWelcomeModal({
        reason: "review",
        next: typeof window !== "undefined" ? window.location.pathname : "/catalog",
        itemName: productName,
      })
      return
    }
    if (isStaff) return
    const client = getClientAuthUser()
    if (client && !clientName.trim()) {
      setClientName(client.fullName)
    }
    setSelectedRating(rating)
    setDraftRating(rating)
    setModalOpen(true)
  }

  const handleCancel = () => {
    setModalOpen(false)
    setComment("")
    setClientName(getClientAuthUser()?.fullName ?? "")
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting || isStaff) return
    setSubmitting(true)

    const clientUser = getClientAuthUser()
    const current = loadData()
    const newReview: Review = {
      id: uid("rv"),
      client: clientName.trim() || clientUser?.fullName || "Cliente vérifiée",
      model: productName,
      rating: draftRating,
      quote: comment.trim() || `Note de ${formatHalf(draftRating)}/5 attribuée en vitrine.`,
      avatar: clientUser?.avatar || productImage || "/couture/wedding2.webp",
      published: false,
    }

    const nextReviews = [newReview, ...current.reviews]
    const nextData = { ...current, reviews: nextReviews }
    saveData(nextData)
    await syncCollectionToDb("reviews", nextReviews)

    setSubmitting(false)
    setModalOpen(false)
    setSelectedRating(draftRating)
    setJustSent(draftRating)
    setComment("")
    setClientName(clientUser?.fullName ?? "")
    onSubmitted?.(draftRating)
  }

  const renderInteractiveStars = (
    activeVal: number,
    isPreviewing: boolean,
    onHover: (v: number | null) => void,
    onPick: (v: number) => void,
    size: "sm" | "lg" = "sm"
  ) => (
    <div
      className={`psr-stars psr-stars-${size} ${isPreviewing ? "is-previewing" : ""}`}
      role="radiogroup"
      aria-label={`Noter ${productName} sur 5 étoiles`}
      onMouseLeave={() => onHover(null)}
    >
      {[0, 1, 2, 3, 4].map((idx) => {
        const diff = activeVal - idx
        const fillPct = diff >= 1 ? 100 : diff >= 0.5 ? 50 : 0
        const isTip = activeVal > idx && activeVal <= idx + 1
        return (
          <button
            key={idx}
            type="button"
            className={`psr-star-btn ${fillPct > 0 ? "is-lit" : ""} ${isTip && isPreviewing ? "is-tip" : ""}`}
            style={{ "--psr-delay": `${idx * 24}ms` } as React.CSSProperties}
            onMouseMove={(e) => onHover(computeHalfFromEvent(e, idx))}
            onFocus={() => onHover(idx + 1)}
            onClick={(e) => onPick(computeHalfFromEvent(e, idx))}
            aria-label={`Donner ${idx + 1} étoile${idx > 0 ? "s" : ""}`}
          >
            <span className="psr-star-base" aria-hidden="true">
              <FontAwesomeIcon icon={faStar} />
            </span>
            <span className="psr-star-fill" style={{ width: `${fillPct}%` }} aria-hidden="true">
              <FontAwesomeIcon icon={faStar} />
            </span>
          </button>
        )
      })}
    </div>
  )

  const modalActiveVal = modalHover ?? draftRating

  return (
    <div className="psr-widget">
      <div className="psr-widget-head">
        <span className="product-modal-option-label psr-label">
          {justSent ? (
            <>
              Votre avis : <strong>Merci</strong>
            </>
          ) : (
            "Votre avis"
          )}
        </span>
      </div>

      {isStaff ? (
        <div
          className="psr-bar"
          style={{
            opacity: 0.78,
            fontSize: "0.74rem",
            display: "flex",
            alignItems: "center",
            gap: "0.45rem",
            padding: "0.45rem 0.65rem",
            borderRadius: "10px",
            background: "rgba(140, 90, 60, 0.08)",
            border: "1px dashed rgba(140, 90, 60, 0.28)",
          }}
        >
          <Lock size={13} style={{ flexShrink: 0 }} />
          <span>Mode Visite ({authUser ? roleLabelFr(authUser.role) : "Atelier"}) — Avis réservé aux clientes.</span>
        </div>
      ) : (
        <div className="psr-bar">
          {renderInteractiveStars(
            displayRating,
            hoverRating !== null,
            setHoverRating,
            handleStarClick,
            "sm"
          )}
          <span className={`psr-score-pill ${displayRating > 0 ? "is-lit" : ""}`}>
            {displayRating > 0 ? `${formatHalf(displayRating)}/5` : "0,5 – 5"}
          </span>
        </div>
      )}

      {modalOpen &&
        createPortal(
          <div
            className="psr-modal-backdrop"
            data-lenis-prevent
            role="dialog"
            aria-modal="true"
            aria-label={`Donner votre avis sur ${productName}`}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) handleCancel()
            }}
          >
            <form ref={modalCardRef} className="psr-modal-card" onSubmit={handleSubmit}>
              <header className="psr-modal-head">
                <div className="psr-modal-head-copy">
                  <span className="psr-modal-eyebrow">
                    <MessageSquareHeart size={13} /> Avis Cliente · Maison Incandescence
                  </span>
                  <h3>{productName}</h3>
                </div>
                <button
                  type="button"
                  className="psr-modal-close"
                  onClick={handleCancel}
                  aria-label="Fermer"
                >
                  <X size={17} />
                </button>
              </header>

              <div className="psr-modal-rating-box">
                {renderInteractiveStars(
                  modalActiveVal,
                  modalHover !== null,
                  setModalHover,
                  (v) => setDraftRating(v),
                  "lg"
                )}
                <div className="psr-modal-rating-caption">
                  <strong>{formatHalf(modalActiveVal)} / 5</strong>
                </div>
              </div>

              <div className="psr-modal-fields">
                <div className="psr-field-21">
                  <span className="psr-field-ico" aria-hidden="true">
                    <User size={15} />
                  </span>
                  <div className="input-effect">
                    <input
                      type="text"
                      className={`effect-21 ${clientName ? "has-content" : ""}`}
                      value={clientName}
                      placeholder=""
                      aria-label="Votre nom (optionnel)"
                      onChange={(e) => setClientName(e.target.value)}
                    />
                    <label>Votre nom</label>
                    <span className="focus-border">
                      <i />
                    </span>
                  </div>
                </div>

                <div className="psr-field-21 psr-field-textarea">
                  <div className="input-effect">
                    <textarea
                      ref={textareaRef}
                      rows={4}
                      className={`effect-21 psr-textarea-21 ${comment ? "has-content" : ""}`}
                      value={comment}
                      placeholder=""
                      aria-label="Expliquez votre note"
                      onChange={(e) => setComment(e.target.value)}
                    />
                    <label>Votre commentaire</label>
                    <span className="focus-border">
                      <i />
                    </span>
                  </div>
                </div>
              </div>

              <footer className="psr-modal-foot">
                <button type="button" className="psr-btn-cancel" onClick={handleCancel}>
                  Annuler
                </button>
                <button type="submit" className="psr-btn-submit" disabled={submitting}>
                  <Check size={15} />
                  <span>{submitting ? "Envoi…" : "Valider l'avis"}</span>
                </button>
              </footer>
            </form>
          </div>,
          document.body
        )}
    </div>
  )
}
