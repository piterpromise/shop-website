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
  onClose: () => void
  onUserUpdated?: (user: AuthUser) => void
}

export default function UserProfilePopup({
  open,
  user,
  onClose,
  onUserUpdated,
}: UserProfilePopupProps) {
  const navigate = useNavigate()
  const [cropOpen, setCropOpen] = useState(false)
  const [savingAvatar, setSavingAvatar] = useState(false)

  const backdropRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const closingRef = useRef(false)

  const animateClose = (afterClose?: () => void) => {
    if (closingRef.current) return
    closingRef.current = true
    const backdrop = backdropRef.current
    const card = cardRef.current
    if (!backdrop || !card) {
      closingRef.current = false
      onClose()
      afterClose?.()
      return
    }

    const tl = gsap.timeline({
      defaults: { force3D: true },
      onComplete: () => {
        closingRef.current = false
        onClose()
        afterClose?.()
      },
    })
    tl.to(card, {
      opacity: 0,
      y: -14,
      scale: 0.94,
      duration: 0.2,
      ease: "power2.in",
    }).to(backdrop, { opacity: 0, duration: 0.16, ease: "power2.in" }, 0.04)
  }

  useLayoutEffect(() => {
    if (!open || !backdropRef.current || !cardRef.current) return
    closingRef.current = false
    const backdrop = backdropRef.current
    const card = cardRef.current
    const items = card.querySelectorAll("[data-upp-item]")

    const tl = gsap.timeline({ defaults: { force3D: true } })
    tl.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power2.out" }, 0)
      .fromTo(
        card,
        { opacity: 0, y: 20, scale: 0.93 },
        { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "power3.out", clearProps: "transform" },
        0.02
      )
      .fromTo(
        items,
        { opacity: 0, y: 10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.22,
          stagger: 0.028,
          ease: "power3.out",
          clearProps: "transform,opacity",
        },
        0.1
      )

    return () => {
      tl.kill()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !cropOpen) animateClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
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
        ref={backdropRef}
        className="upp-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Profil utilisateur"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) animateClose()
        }}
      >
        <div ref={cardRef} className="upp-card">
          <div className="upp-ribbon" aria-hidden="true" />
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
