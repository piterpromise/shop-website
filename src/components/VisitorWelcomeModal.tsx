import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useNavigate } from "react-router-dom"
import gsap from "gsap"
import {
  ArrowRight,
  CalendarHeart,
  LogIn,
  Scissors,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react"
import "./VisitorWelcomeModal.css"

export type VisitorActionReason = "order" | "fitting" | "contact" | "review" | "general"

export interface VisitorWelcomeDetail {
  reason?: VisitorActionReason
  next?: string
  itemName?: string
}

const VISITOR_WELCOME_EVENT = "maison-visitor-welcome-open"

/**
 * Ouvre le popup d'accueil chaleureux depuis n'importe quelle action visiteur du site.
 */
export function openVisitorWelcomeModal(detail: VisitorWelcomeDetail = {}) {
  if (typeof window === "undefined") return
  window.dispatchEvent(new CustomEvent<VisitorWelcomeDetail>(VISITOR_WELCOME_EVENT, { detail }))
}

const REASON_COPY: Record<
  VisitorActionReason,
  { kicker: string; title: string; subtitle: (item?: string) => string }
> = {
  order: {
    kicker: "Bienvenue à la Maison Incandescence",
    title: "Votre création sur-mesure vous attend.",
    subtitle: (item) =>
      item
        ? `Nous sommes ravies de votre coup de cœur pour « ${item} ». Créez votre espace personnel en quelques secondes pour passer commande, régler en XAF et suivre chaque étape de sa confection en direct.`
        : "Nous sommes ravies de vous accueillir dans notre atelier. Créez votre espace personnel en quelques secondes pour commander vos tenues, régler en XAF et suivre leur confection en temps réel.",
  },
  fitting: {
    kicker: "Salon Privé · Yaoundé",
    title: "Réservons votre moment d'essayage.",
    subtitle: () =>
      "Pour planifier votre séance d'essayage sur-mesure, recevoir votre confirmation par e-mail et retrouver vos rendez-vous dans votre carnet personnel, créez simplement votre compte cliente.",
  },
  contact: {
    kicker: "Conciergerie Haute Couture",
    title: "Échangeons autour de votre projet.",
    subtitle: () =>
      "Notre couturière phare répond personnellement à chacune de vos demandes. Créez votre compte en quelques instants pour envoyer votre message et recevoir nos réponses en direct.",
  },
  review: {
    kicker: "Votre Regard Compte",
    title: "Partagez votre impression sur la Maison.",
    subtitle: (item) =>
      item
        ? `Merci de vouloir noter « ${item} ». Créez votre compte cliente pour publier votre avis vérifié et enrichir le carnet de la Maison.`
        : "Merci de votre intérêt ! Créez votre compte cliente en quelques secondes pour partager votre avis vérifié avec l'atelier.",
  },
  general: {
    kicker: "Bienvenue à la Maison Incandescence",
    title: "Ravies de vous accueillir dans notre atelier.",
    subtitle: () =>
      "Créez votre compte cliente gratuitement pour commander vos tenues sur-mesure, réserver vos essayages privés et suivre la confection de vos pièces étape par étape.",
  },
}

export default function VisitorWelcomeModal() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [detail, setDetail] = useState<VisitorWelcomeDetail>({ reason: "general" })
  const backdropRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const closingRef = useRef(false)

  useEffect(() => {
    const onOpen = (e: Event) => {
      const custom = e as CustomEvent<VisitorWelcomeDetail>
      closingRef.current = false
      setDetail(custom.detail ?? { reason: "general" })
      setOpen(true)
    }
    window.addEventListener(VISITOR_WELCOME_EVENT, onOpen)
    return () => window.removeEventListener(VISITOR_WELCOME_EVENT, onOpen)
  }, [])

  const closeWithAnim = useCallback((afterClose?: () => void) => {
    if (closingRef.current) return
    closingRef.current = true
    const backdrop = backdropRef.current
    const card = cardRef.current
    if (!backdrop || !card) {
      closingRef.current = false
      setOpen(false)
      afterClose?.()
      return
    }
    const tl = gsap.timeline({
      defaults: { force3D: true },
      onComplete: () => {
        closingRef.current = false
        setOpen(false)
        afterClose?.()
      },
    })
    tl.to(card, { y: 14, scale: 0.95, opacity: 0, duration: 0.18, ease: "power2.in" }, 0)
      .to(backdrop, { opacity: 0, duration: 0.2, ease: "power2.in" }, 0.03)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        closeWithAnim()
      }
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [open, closeWithAnim])

  useLayoutEffect(() => {
    if (!open || !backdropRef.current || !cardRef.current) return
    const backdrop = backdropRef.current
    const card = cardRef.current
    const items = card.querySelectorAll<HTMLElement>("[data-vwm-anim]")

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { force3D: true } })
      tl.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.24, ease: "power2.out" }, 0)
        .fromTo(
          card,
          { opacity: 0, y: 24, scale: 0.94 },
          { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: "back.out(1.4)", clearProps: "transform,opacity" },
          0.04
        )
        .fromTo(
          items,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.28, stagger: 0.045, ease: "power3.out", clearProps: "transform,opacity" },
          0.12
        )
    }, backdrop)

    return () => ctx.revert()
  }, [open])

  if (!open) return null

  const reason: VisitorActionReason = detail.reason ?? "general"
  const copy = REASON_COPY[reason] ?? REASON_COPY.general
  const nextPath = detail.next || (typeof window !== "undefined" ? window.location.pathname : "/home")

  const goAuth = (mode: "register" | "login") => {
    const qs = new URLSearchParams({
      mode,
      reason,
      next: nextPath,
    })
    closeWithAnim(() => navigate(`/auth?${qs.toString()}`))
  }

  return createPortal(
    <div
      ref={backdropRef}
      className="vwm-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vwm-title"
      data-lenis-prevent
      onClick={(e) => {
        if (e.target === e.currentTarget) closeWithAnim()
      }}
    >
      <div ref={cardRef} className="vwm-card">
        <button
          type="button"
          className="vwm-close"
          onClick={() => closeWithAnim()}
          aria-label="Fermer la fenêtre d'accueil"
        >
          <X size={18} />
        </button>

        <div className="vwm-brand" data-vwm-anim>
          <img src="/logo-maison.jpg" alt="Maison Incandescence" />
          <span className="vwm-kicker">
            <Sparkles size={13} />
            {copy.kicker}
          </span>
        </div>

        <h2 id="vwm-title" className="vwm-title" data-vwm-anim>
          {copy.title}
        </h2>

        <p className="vwm-subtitle" data-vwm-anim>
          {copy.subtitle(detail.itemName)}
        </p>

        <div className="vwm-perks" data-vwm-anim>
          <div className="vwm-perk">
            <span className="vwm-perk-ico">
              <ShoppingBag size={15} />
            </span>
            <div>
              <strong>Commandes sur-mesure</strong>
              <small>Paiement XAF &amp; bordereau officiel</small>
            </div>
          </div>
          <div className="vwm-perk">
            <span className="vwm-perk-ico">
              <Scissors size={15} />
            </span>
            <div>
              <strong>Suivi confection en direct</strong>
              <small>Courbes &amp; dates de livraison</small>
            </div>
          </div>
          <div className="vwm-perk">
            <span className="vwm-perk-ico">
              <CalendarHeart size={15} />
            </span>
            <div>
              <strong>Essayages &amp; conciergerie</strong>
              <small>Rendez-vous privés à Yaoundé</small>
            </div>
          </div>
        </div>

        <div className="vwm-actions" data-vwm-anim>
          <button
            type="button"
            className="vwm-btn-primary"
            onClick={() => goAuth("register")}
          >
            <span>Créer mon compte gratuitement</span>
            <ArrowRight size={16} />
          </button>

          <button
            type="button"
            className="vwm-btn-secondary"
            onClick={() => goAuth("login")}
          >
            <LogIn size={15} />
            <span>J&apos;ai déjà un compte · Me connecter</span>
          </button>

          <button
            type="button"
            className="vwm-btn-ghost"
            onClick={() => closeWithAnim()}
          >
            Continuer ma visite
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
