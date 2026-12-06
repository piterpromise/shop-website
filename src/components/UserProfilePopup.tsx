import React, { useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useNavigate } from "react-router-dom"
import gsap from "gsap"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
  faArrowRightFromBracket,
  faCamera,
  faChartLine,
  faEnvelope,
  faPhone,
  faScissors,
  faXmark,
} from "@fortawesome/free-solid-svg-icons"
import AvatarCropModal from "./AvatarCropModal"
import { clearAuthUser, roleLabelFr, setAuthUser, type AuthUser } from "@/lib/authSession"
import "./UserProfilePopup.css"

interface UserProfilePopupProps {
  open: boolean
  user: AuthUser
  anchorRef?: React.RefObject<HTMLElement | null>
  onClose: () => void
  onUserUpdated?: (user: AuthUser) => void
}

export default function UserProfilePopup({
  open,
  user,
  anchorRef,
  onClose,
  onUserUpdated,
}: UserProfilePopupProps) {
  const navigate = useNavigate()
  const [cropOpen, setCropOpen] = useState(false)
  const [savingAvatar, setSavingAvatar] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number; pointerLeft: number }>({
    top: 74,
    left: 24,
    pointerLeft: 320,
  })

  const cardRef = useRef<HTMLDivElement>(null)
  const closingRef = useRef(false)

  const computePosition = () => {
    const anchor = anchorRef?.current
    if (!anchor) return
    const rect = anchor.getBoundingClientRect()
    const cardWidth = Math.min(370, window.innerWidth - 24)
    const anchorCenterX = rect.left + rect.width / 2
    // Place le bord droit de la carte juste au-delà de l'avatar pour que le pointeur reste bien dans la zone droite
    const idealLeft = rect.right + 14 - cardWidth
    const left = Math.max(12, Math.min(window.innerWidth - cardWidth - 12, idealLeft))
    const pointerLeft = Math.max(24, Math.min(cardWidth - 34, anchorCenterX - left - 7))
    setPos({
      top: rect.bottom + 12,
      left,
      pointerLeft,
    })
  }

  const animateClose = (afterClose?: () => void) => {
    if (closingRef.current) return
    closingRef.current = true
    const card = cardRef.current
    if (!card) {
      closingRef.current = false
      onClose()
      afterClose?.()
      return
    }

    gsap.to(card, {
      opacity: 0,
      y: -10,
      scale: 0.93,
      duration: 0.18,
      ease: "power2.in",
      force3D: true,
      onComplete: () => {
        closingRef.current = false
        onClose()
        afterClose?.()
      },
    })
  }

  useLayoutEffect(() => {
    if (!open) return
    computePosition()
    closingRef.current = false
    const card = cardRef.current
    if (!card) return
    const items = card.querySelectorAll("[data-upp-item]")

    const tl = gsap.timeline({ defaults: { force3D: true } })
    tl.fromTo(
      card,
      { opacity: 0, y: -12, scale: 0.92, transformOrigin: "top right" },
      { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: "power3.out", clearProps: "transform" },
      0
    ).fromTo(
      items,
      { opacity: 0, y: 8 },
      {
        opacity: 1,
        y: 0,
        duration: 0.18,
        stagger: 0.024,
        ease: "power3.out",
        clearProps: "transform,opacity",
      },
      0.06
    )

    return () => {
      tl.kill()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onOutside = (e: MouseEvent) => {
      if (cropOpen) return
      const target = e.target as Node
      if (cardRef.current?.contains(target) || anchorRef?.current?.contains(target)) {
        return
      }
      animateClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !cropOpen) animateClose()
    }
    window.addEventListener("mousedown", onOutside)
    window.addEventListener("keydown", onKey)
    window.addEventListener("resize", computePosition, { passive: true })
    window.addEventListener("scroll", computePosition, { passive: true })
    return () => {
      window.removeEventListener("mousedown", onOutside)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("resize", computePosition)
      window.removeEventListener("scroll", computePosition)
    }
  }, [open, cropOpen])

  const handleAvatarConfirmed = async (croppedDataUrl: string) => {
    setCropOpen(false)
    setSavingAvatar(true)
    const optimistic: AuthUser = { ...user, avatar: croppedDataUrl }
    setAuthUser(optimistic)
    onUserUpdated?.(optimistic)

    try {
      const res = await fetch("/api/site/auth/update-avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, avatar: croppedDataUrl }),
      })
      const json = (await res.json()) as { ok?: boolean; user?: AuthUser }
      if (json.ok && json.user) {
        setAuthUser(json.user)
        onUserUpdated?.(json.user)
      }
    } catch {
      /* optimistic update already persisted locally */
    } finally {
      setSavingAvatar(false)
    }
  }

  if (!open) return null

  const initials = (user.fullName || "MI")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()

  const isClient = user.role === "cliente"

  return createPortal(
    <>
      <div
        ref={cardRef}
        className="upp-popover"
        style={{ top: pos.top, left: pos.left }}
        role="dialog"
        aria-label="Profil utilisateur"
      >
        <span
          className="upp-pointer"
          style={{ left: pos.pointerLeft }}
          aria-hidden="true"
        />
        <button
          type="button"
          className="upp-close"
          onClick={() => animateClose()}
          aria-label="Fermer le profil"
        >
          <FontAwesomeIcon icon={faXmark} />
        </button>

        <div className="upp-hero" data-upp-item>
          <button
            type="button"
            className="upp-avatar-btn"
            onClick={() => setCropOpen(true)}
            title="Changer votre photo de profil"
          >
            {user.avatar ? (
              <img src={user.avatar} alt={user.fullName} />
            ) : (
              <span className="upp-avatar-initials">{initials}</span>
            )}
            <span className="upp-avatar-edit" aria-hidden="true">
              <FontAwesomeIcon icon={faCamera} />
            </span>
          </button>

          <div className="upp-identity">
            <span className="upp-role-badge">{roleLabelFr(user.role)}</span>
            <h3>{user.fullName}</h3>
            {savingAvatar && <small className="upp-saving">Mise à jour photo…</small>}
          </div>
        </div>

        <div className="upp-info-list" data-upp-item>
          <div className="upp-info-row">
            <FontAwesomeIcon icon={faEnvelope} />
            <span>{user.email}</span>
          </div>
          {user.phone && (
            <div className="upp-info-row">
              <FontAwesomeIcon icon={faPhone} />
              <span>{user.phone}</span>
            </div>
          )}
        </div>

        <div className="upp-actions" data-upp-item>
          <button
            type="button"
            className="upp-btn-primary"
            onClick={() => animateClose(() => navigate("/dashboard"))}
          >
            <FontAwesomeIcon icon={isClient ? faScissors : faChartLine} />
            <span>{isClient ? "Suivi de mes commandes" : "Ouvrir le Dashboard"}</span>
          </button>

          <button
            type="button"
            className="upp-btn-secondary"
            onClick={() => setCropOpen(true)}
          >
            <FontAwesomeIcon icon={faCamera} />
            <span>Changer ma photo</span>
          </button>

          <button
            type="button"
            className="upp-btn-logout"
            onClick={() =>
              animateClose(() => {
                clearAuthUser()
                navigate("/home")
              })
            }
          >
            <FontAwesomeIcon icon={faArrowRightFromBracket} />
            <span>Se déconnecter</span>
          </button>
        </div>
      </div>

      <AvatarCropModal
        open={cropOpen}
        initialImage={user.avatar}
        onClose={() => setCropOpen(false)}
        onConfirm={handleAvatarConfirmed}
      />
    </>,
    document.body
  )
}
