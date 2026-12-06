import React, { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
  faCamera,
  faCheck,
  faMagnifyingGlassMinus,
  faMagnifyingGlassPlus,
  faRotateLeft,
  faUpload,
  faXmark,
} from "@fortawesome/free-solid-svg-icons"

interface AvatarCropModalProps {
  open: boolean
  initialImage?: string
  onClose: () => void
  onConfirm: (croppedDataUrl: string) => void
}

const VIEWPORT_SIZE = 248
const EXPORT_SIZE = 256

export default function AvatarCropModal({
  open,
  initialImage,
  onClose,
  onConfirm,
}: AvatarCropModalProps) {
  const [src, setSrc] = useState<string>(initialImage || "")
  const [imgSize, setImgSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 })
  const [zoom, setZoom] = useState<number>(1.15)
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number }>({
    x: 0,
    y: 0,
    ox: 0,
    oy: 0,
  })
  const imgRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    if (!open) return
    if (initialImage && !src) setSrc(initialImage)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, initialImage, src, onClose])

  useEffect(() => {
    if (!src) return
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.onload = () => {
      imgRef.current = img
      setImgSize({ w: img.naturalWidth, h: img.naturalHeight })
      setZoom(1.1)
      setOffset({ x: 0, y: 0 })
    }
    img.src = src
  }, [src])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setSrc(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  // Base scale so the shorter edge always fills the circular viewport
  const baseScale =
    imgSize.w > 0 && imgSize.h > 0
      ? Math.max(VIEWPORT_SIZE / imgSize.w, VIEWPORT_SIZE / imgSize.h)
      : 1

  const clampOffset = (nx: number, ny: number, z: number) => {
    const drawW = imgSize.w * baseScale * z
    const drawH = imgSize.h * baseScale * z
    const maxX = Math.max(0, (drawW - VIEWPORT_SIZE) / 2)
    const maxY = Math.max(0, (drawH - VIEWPORT_SIZE) / 2)
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!src) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    const dx = e.clientX - dragStartRef.current.x
    const dy = e.clientY - dragStartRef.current.y
    setOffset(clampOffset(dragStartRef.current.ox + dx, dragStartRef.current.oy + dy, zoom))
  }

  const handlePointerUp = () => {
    setDragging(false)
  }

  const handleZoomChange = (nextZoom: number) => {
    setZoom(nextZoom)
    setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom))
  }

  const handleExport = () => {
    const img = imgRef.current
    if (!img || !src) return
    const canvas = document.createElement("canvas")
    canvas.width = EXPORT_SIZE
    canvas.height = EXPORT_SIZE
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const ratio = EXPORT_SIZE / VIEWPORT_SIZE
    const drawW = imgSize.w * baseScale * zoom * ratio
    const drawH = imgSize.h * baseScale * zoom * ratio
    const drawX = EXPORT_SIZE / 2 - drawW / 2 + offset.x * ratio
    const drawY = EXPORT_SIZE / 2 - drawH / 2 + offset.y * ratio

    ctx.fillStyle = "#181512"
    ctx.fillRect(0, 0, EXPORT_SIZE, EXPORT_SIZE)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(img, drawX, drawY, drawW, drawH)

    const out = canvas.toDataURL("image/webp", 0.88)
    onConfirm(out)
  }

  if (!open) return null

  return createPortal(
    <div
      className="auth-crop-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Cadrer votre photo de profil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="auth-crop-card">
        <header className="auth-crop-head">
          <div>
            <span className="auth-crop-eyebrow">
              <FontAwesomeIcon icon={faCamera} /> Photo de profil
            </span>
            <h3>Calibrer &amp; cadrer votre visage</h3>
          </div>
          <button type="button" className="auth-crop-close" onClick={onClose} aria-label="Fermer">
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </header>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={handleFileChange}
        />

        <div className="auth-crop-stage">
          {src ? (
            <div
              className={`auth-crop-viewport ${dragging ? "is-dragging" : ""}`}
              style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              <img
                src={src}
                alt="Aperçu photo de profil"
                draggable={false}
                className="auth-crop-img"
                style={{
                  width: imgSize.w * baseScale * zoom,
                  height: imgSize.h * baseScale * zoom,
                  transform: `translate3d(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px), 0)`,
                }}
              />
              {/* Repère circulaire de cadrage du visage */}
              <div className="auth-crop-face-guide" aria-hidden="true" />
            </div>
          ) : (
            <button
              type="button"
              className="auth-crop-empty"
              onClick={() => fileInputRef.current?.click()}
            >
              <FontAwesomeIcon icon={faUpload} />
              <strong>Choisir une photo</strong>
              <small>JPG, PNG ou WebP · Glissez pour cadrer le visage</small>
            </button>
          )}
        </div>

        {src && (
          <div className="auth-crop-controls">
            <div className="auth-crop-zoom-row">
              <button
                type="button"
                className="auth-crop-mini-btn"
                onClick={() => handleZoomChange(Math.max(1, +(zoom - 0.15).toFixed(2)))}
                aria-label="Dézoomer"
              >
                <FontAwesomeIcon icon={faMagnifyingGlassMinus} />
              </button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.02}
                value={zoom}
                onChange={(e) => handleZoomChange(Number(e.target.value))}
                aria-label="Zoom de l'image"
              />
              <button
                type="button"
                className="auth-crop-mini-btn"
                onClick={() => handleZoomChange(Math.min(3, +(zoom + 0.15).toFixed(2)))}
                aria-label="Zoomer"
              >
                <FontAwesomeIcon icon={faMagnifyingGlassPlus} />
              </button>
              <button
                type="button"
                className="auth-crop-mini-btn"
                onClick={() => {
                  setZoom(1.1)
                  setOffset({ x: 0, y: 0 })
                }}
                title="Réinitialiser le cadrage"
              >
                <FontAwesomeIcon icon={faRotateLeft} />
              </button>
            </div>
            <p className="auth-crop-hint">
              Glissez l&apos;image pour centrer votre visage dans le cercle.
            </p>
          </div>
        )}

        <footer className="auth-crop-foot">
          <button
            type="button"
            className="auth-crop-btn-ghost"
            onClick={() => fileInputRef.current?.click()}
          >
            <FontAwesomeIcon icon={faUpload} />
            <span>{src ? "Changer d'image" : "Importer"}</span>
          </button>
          <div className="auth-crop-foot-right">
            <button type="button" className="auth-crop-btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button
              type="button"
              className="auth-crop-btn-primary"
              disabled={!src}
              onClick={handleExport}
            >
              <FontAwesomeIcon icon={faCheck} />
              <span>Valider la photo</span>
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body
  )
}
