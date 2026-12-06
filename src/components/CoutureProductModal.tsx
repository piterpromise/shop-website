import React, { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import {
  X,
  Star,
  Sparkles,
  ShoppingBag,
  CheckCircle2,
  Clock,
  Scissors,
  Layers,
  ShieldCheck,
} from "lucide-react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faStar } from "@fortawesome/free-solid-svg-icons"
import { type Product, getProductCoutureSpecs } from "@/data/catalog"
import { CoutureToast } from "@/components/CoutureToast"
import ProductStarRating from "@/components/ProductStarRating"
import { getAuthUser, isStaffUser, roleLabelFr } from "@/lib/authSession"
import { openVisitorWelcomeModal } from "@/components/VisitorWelcomeModal"

export interface ModalOrigin {
  left: number
  top: number
  width: number
  height: number
  sourceEl: HTMLElement | null
}

interface CoutureProductModalProps {
  product: Product | null
  origin: ModalOrigin | null
  onClose: () => void
  onAddToCart?: (product: Product, color: string, size: string) => void
  onOrderModel?: (product: Product, color: string, size: string) => void
  onToggleFitting?: (productId: number) => void
  isFittingBooked?: boolean
}

export default function CoutureProductModal({
  product,
  origin,
  onClose,
  onAddToCart,
  onOrderModel,
}: CoutureProductModalProps) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const imageColRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const detailsColRef = useRef<HTMLDivElement>(null)
  const isClosingRef = useRef<boolean>(false)
  const guaranteesRef = useRef<HTMLDivElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)

  const [selectedColorIndex, setSelectedColorIndex] = useState<number>(0)
  const [selectedSize, setSelectedSize] = useState<string>("")
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // Animation GSAP de compression et décompression des éléments du dessus lors de l'apparition de l'alerte
  useEffect(() => {
    if (toastMessage) {
      const targets = [actionsRef.current, guaranteesRef.current].filter(Boolean)
      if (targets.length === 0) return

      gsap.killTweensOf(targets)
      const tl = gsap.timeline()

      // Phase 1 : Compression / contraction élastique vers le bas
      tl.to(targets, {
        scaleY: 0.90,
        scaleX: 1.025,
        y: 4,
        transformOrigin: "center bottom",
        duration: 0.12,
        ease: "power2.in",
      })
      // Phase 2 : Décompression et retour fluide avec rebond
      .to(targets, {
        scaleY: 1,
        scaleX: 1,
        y: 0,
        duration: 0.48,
        ease: "elastic.out(1.15, 0.4)",
      })
    }
  }, [toastMessage])

  // Glider pour la sélection de taille
  const sizeNavRef = useRef<HTMLDivElement>(null)
  const sizeTabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [sizeGlider, setSizeGlider] = useState<{ left: number; width: number }>({
    left: 4,
    width: 60,
  })

  // Synchronisation au changement de produit + verrouillage strict du scroll arrière-plan
  useEffect(() => {
    if (!product) return
    setSelectedColorIndex(0)
    setSelectedSize(product.sizes[0] || "Sur-Mesure")
    isClosingRef.current = false

    const html = document.documentElement
    const prevHtmlOverflow = html.style.overflow
    const prevBodyOverflow = document.body.style.overflow
    html.style.overflow = "hidden"
    document.body.style.overflow = "hidden"

    return () => {
      html.style.overflow = prevHtmlOverflow
      document.body.style.overflow = prevBodyOverflow
    }
  }, [product])

  // Glider taille
  useEffect(() => {
    if (!product) return
    const activeIdx = product.sizes.indexOf(selectedSize)
    const btn = sizeTabRefs.current[activeIdx >= 0 ? activeIdx : 0]
    const nav = sizeNavRef.current
    if (btn && nav) {
      const bRect = btn.getBoundingClientRect()
      const nRect = nav.getBoundingClientRect()
      setSizeGlider({
        left: bRect.left - nRect.left,
        width: bRect.width,
      })
    }
  }, [selectedSize, product])

  // Animation GSAP d'ouverture d'extension d'image
  useEffect(() => {
    if (!product || !origin) return

    const backdropEl = backdropRef.current
    const popupEl = popupRef.current
    const imageColEl = imageColRef.current
    const imgEl = imgRef.current
    const detailsColEl = detailsColRef.current

    if (!popupEl || !imageColEl || !backdropEl || !detailsColEl) return

    const vw = window.innerWidth
    const vh = window.innerHeight
    const isStacked = vw <= 900

    const targetW = isStacked
      ? Math.round(vw * 0.94)
      : Math.round(Math.min(vw * 0.86, Math.max(vw * 0.8, 1020)))
    const targetH = isStacked
      ? Math.round(vh * 0.91)
      : Math.round(Math.min(vh * 0.88, 860))
    const targetLeft = Math.round((vw - targetW) / 2)
    const targetTop = Math.round((vh - targetH) / 2)

    const targetImgW = isStacked ? targetW : Math.round(targetW * 0.49)
    const targetImgH = isStacked ? Math.round(Math.min(350, targetH * 0.39)) : targetH
    const targetRightW = isStacked ? targetW : targetW - targetImgW
    const targetRightH = isStacked ? targetH - targetImgH : targetH

    gsap.set(detailsColEl, {
      width: targetRightW,
      minWidth: targetRightW,
      maxWidth: targetRightW,
      height: targetRightH,
      opacity: 1,
    })

    // Point de départ : exactement sur les coordonnées de l'image cliquée
    gsap.set(backdropEl, { opacity: 0 })
    gsap.set(popupEl, {
      opacity: 1,
      left: origin.left,
      top: origin.top,
      width: origin.width,
      height: origin.height,
      borderRadius: "24px",
      overflowY: isStacked ? "auto" : "hidden",
    })
    gsap.set(imageColEl, {
      width: origin.width,
      height: origin.height,
      borderTopLeftRadius: "24px",
      borderBottomLeftRadius: "24px",
      borderTopRightRadius: "24px",
      borderBottomRightRadius: "24px",
    })
    if (imgEl) {
      gsap.set(imgEl, { scale: 1.1 })
    }

    if (origin.sourceEl) {
      gsap.set(origin.sourceEl, { autoAlpha: 0, pointerEvents: "none" })
    }

    const staggerItems = popupEl.querySelectorAll(".product-modal-stagger-item")
    const floatingBadges = popupEl.querySelectorAll(
      ".product-modal-badge, .product-modal-img-caption"
    )
    const closeBtn = popupEl.querySelector(".product-modal-close")

    gsap.set(staggerItems, { opacity: 0, y: 22 })
    if (floatingBadges.length > 0) gsap.set(floatingBadges, { opacity: 0, y: 14 })
    if (closeBtn) gsap.set(closeBtn, { opacity: 0, scale: 0.8 })

    const openTl = gsap.timeline({
      onComplete: () => {
        if (isStacked) {
          popupEl.style.overflowY = "auto"
          gsap.set(detailsColEl, {
            width: "100%",
            minWidth: "100%",
            maxWidth: "100%",
            height: "auto",
          })
        }
      },
    })

    openTl.to(
      backdropEl,
      {
        opacity: 1,
        duration: 0.35,
        ease: "power2.out",
      },
      0
    )

    openTl.to(
      popupEl,
      {
        left: targetLeft,
        top: targetTop,
        width: targetW,
        height: targetH,
        borderRadius: "28px",
        duration: 0.72,
        ease: "expo.out",
      },
      0
    )

    openTl.to(
      imageColEl,
      {
        width: targetImgW,
        height: targetImgH,
        borderTopLeftRadius: "28px",
        borderBottomLeftRadius: isStacked ? "0px" : "28px",
        borderTopRightRadius: isStacked ? "28px" : "0px",
        borderBottomRightRadius: "0px",
        duration: 0.72,
        ease: "expo.out",
      },
      0
    )

    if (imgEl) {
      openTl.to(
        imgEl,
        {
          scale: 1,
          duration: 0.85,
          ease: "expo.out",
        },
        0
      )
    }

    if (closeBtn) {
      openTl.to(
        closeBtn,
        {
          opacity: 1,
          scale: 1,
          duration: 0.35,
          ease: "back.out(2)",
        },
        0.35
      )
    }

    if (floatingBadges.length > 0) {
      openTl.to(
        floatingBadges,
        {
          opacity: 1,
          y: 0,
          duration: 0.45,
          stagger: 0.08,
          ease: "power2.out",
        },
        0.38
      )
    }

    openTl.to(
      staggerItems,
      {
        opacity: 1,
        y: 0,
        duration: 0.5,
        stagger: 0.045,
        ease: "power2.out",
      },
      0.3
    )

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose()
    }
    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      openTl.kill()
      if (origin.sourceEl) {
        gsap.set(origin.sourceEl, {
          autoAlpha: 1,
          pointerEvents: "auto",
          clearProps: "opacity,visibility,pointerEvents",
        })
      }
    }
  }, [product, origin])

  // Fermeture animée avec retour vers la carte d'origine
  const handleClose = () => {
    if (!product || isClosingRef.current) return
    isClosingRef.current = true

    const sourceEl = origin?.sourceEl || null
    const imgContainerEl =
      (sourceEl?.querySelector(".product-image-container") as HTMLElement | null) || sourceEl
    const liveRect = imgContainerEl
      ? imgContainerEl.getBoundingClientRect()
      : origin || {
          left: window.innerWidth / 2 - 210,
          top: window.innerHeight / 2 - 290,
          width: 420,
          height: 580,
        }

    const backdropEl = backdropRef.current
    const popupEl = popupRef.current
    const imageColEl = imageColRef.current
    const imgEl = imgRef.current
    const detailsColEl = detailsColRef.current

    if (!popupEl || !imageColEl || !backdropEl) {
      if (sourceEl) {
        gsap.set(sourceEl, {
          autoAlpha: 1,
          pointerEvents: "auto",
          clearProps: "opacity,visibility,pointerEvents",
        })
      }
      onClose()
      return
    }

    const floatingBadges = popupEl.querySelectorAll(
      ".product-modal-badge, .product-modal-img-caption"
    )
    const closeBtn = popupEl.querySelector(".product-modal-close")
    popupEl.scrollTop = 0
    popupEl.style.overflowY = "hidden"

    const closeTl = gsap.timeline({
      onComplete: () => {
        if (sourceEl) {
          gsap.set(sourceEl, {
            autoAlpha: 1,
            pointerEvents: "auto",
            clearProps: "opacity,visibility,pointerEvents",
          })
        }
        onClose()
      },
    })

    closeTl.to(
      [detailsColEl, closeBtn, ...Array.from(floatingBadges)].filter(Boolean),
      {
        opacity: 0,
        duration: 0.18,
        ease: "power2.out",
      },
      0
    )

    closeTl.to(
      popupEl,
      {
        left: liveRect.left,
        top: liveRect.top,
        width: liveRect.width,
        height: liveRect.height,
        borderRadius: "24px",
        duration: 0.62,
        ease: "expo.inOut",
      },
      0
    )

    closeTl.to(
      imageColEl,
      {
        width: liveRect.width,
        height: liveRect.height,
        borderTopLeftRadius: "24px",
        borderBottomLeftRadius: "24px",
        borderTopRightRadius: "24px",
        borderBottomRightRadius: "24px",
        duration: 0.62,
        ease: "expo.inOut",
      },
      0
    )

    if (imgEl) {
      closeTl.to(
        imgEl,
        {
          scale: 1,
          duration: 0.62,
          ease: "expo.inOut",
        },
        0
      )
    }

    closeTl.to(
      backdropEl,
      {
        opacity: 0,
        duration: 0.36,
        ease: "power2.inOut",
      },
      0.22
    )
  }

  if (!product) return null

  const coutureSpecs = getProductCoutureSpecs(product)

  return (
    <div
      ref={backdropRef}
      className="product-modal-backdrop product-modal-backdrop-ext"
      data-lenis-prevent
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Détails de ${product.name}`}
    >
      <div
        ref={popupRef}
        className="product-modal-card product-modal-card-ext"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-close-sticky-anchor">
          <button
            className="product-modal-close"
            onClick={handleClose}
            aria-label="Fermer la vue détaillée"
          >
            <X size={20} />
          </button>
        </div>

        <div className="product-modal-body product-modal-body-ext">
          {/* Colonne Gauche : Grande Image en Extension */}
          <div
            ref={imageColRef}
            className={`product-modal-image-col product-modal-image-col-ext ${product.color}`}
          >
            {product.badge && (
              <span className="product-modal-badge">{product.badge}</span>
            )}
            <img
              ref={imgRef}
              src={product.image}
              alt={product.name}
              className="product-modal-img product-modal-img-ext"
            />

            <div className="product-modal-img-caption">
              <div className="product-modal-img-caption-top">
                <span className="caption-pulse-dot" />
                <span>MAISON INCANDESCENCE · PIÈCE FAÇONNÉE MAIN</span>
              </div>
              <p className="product-modal-img-caption-sub">
                {coutureSpecs.leadTime} • {coutureSpecs.fittings}
              </p>
            </div>
          </div>

          {/* Colonne Droite : Spécifications Haute Couture & Personnalisation */}
          <div
            ref={detailsColRef}
            className="product-modal-details-col product-modal-details-col-ext"
            data-lenis-prevent
          >
            <div className="product-modal-header product-modal-stagger-item">
              <span className="product-modal-category">{product.category}</span>
              <span className="product-modal-model-badge">Réf: {product.model}</span>
              <span className="product-modal-atelier-tag">Sur-Mesure Atelier</span>
            </div>

            <h2 className="product-modal-title product-modal-stagger-item">
              {product.name}
            </h2>

            <div className="product-modal-price-row product-modal-stagger-item">
              <span className="product-modal-price">{product.price}</span>
              <div className="product-modal-rating">
                <span className="star">
                  <FontAwesomeIcon icon={faStar} />
                </span>
                <span className="rating-score">{product.rating}</span>
                <span className="rating-count">({product.reviewsCount} avis vérifiés)</span>
              </div>
            </div>

            <p className="product-modal-description product-modal-stagger-item">
              {product.longDescription || product.description}
            </p>

            {/* Grille de 3 Cartes Techniques Haute Couture */}
            <div className="product-modal-specs-grid product-modal-stagger-item">
              <div className="product-modal-spec-card">
                <span className="spec-card-label">
                  <Scissors size={12} /> ÉTOFFE NOBLE
                </span>
                <strong className="spec-card-value">{coutureSpecs.fabric}</strong>
              </div>
              <div className="product-modal-spec-card">
                <span className="spec-card-label">
                  <Clock size={12} /> TEMPS D'ATELIER
                </span>
                <strong className="spec-card-value">{coutureSpecs.craftHours}</strong>
              </div>
              <div className="product-modal-spec-card">
                <span className="spec-card-label">
                  <Layers size={12} /> ACCOMPAGNEMENT
                </span>
                <strong className="spec-card-value">{coutureSpecs.fittings}</strong>
              </div>
            </div>

            {/* Note d'atelier & architecture de la silhouette */}
            <div className="product-modal-structure-box product-modal-stagger-item">
              <div className="structure-box-header">
                <Sparkles size={14} />
                <span>Signature de Façonnage</span>
              </div>
              <p className="structure-box-text">{coutureSpecs.structureNote}</p>
            </div>

            {/* Nuancier & Mesures à gauche + Widget d'Avis interactif à droite */}
            <div className="product-modal-options-split product-modal-stagger-item">
              <div className="product-modal-options-left">
                {/* Nuancier d'Atelier */}
                <div className="product-modal-option-group">
                  <label className="product-modal-option-label">
                    Nuancier d'Atelier :{" "}
                    <strong>{product.colors[selectedColorIndex]?.name}</strong>
                  </label>
                  <div className="product-modal-color-swatches">
                    {product.colors.map((color, idx) => (
                      <button
                        key={color.name}
                        type="button"
                        className={`color-swatch-btn ${idx === selectedColorIndex ? "active" : ""}`}
                        onClick={() => setSelectedColorIndex(idx)}
                        title={color.name}
                        style={{ backgroundColor: color.hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* Sélecteur de Mesures / Tailles avec Glider fluide */}
                <div className="product-modal-option-group">
                  <div className="size-label-row">
                    <label className="product-modal-option-label">
                      Mesures &amp; Patronage : <strong>{selectedSize}</strong>
                    </label>
                  </div>
                  <div
                    ref={sizeNavRef}
                    className="product-modal-size-grid"
                    role="tablist"
                    aria-label="Sélection des mesures"
                  >
                    <span
                      className="segmented-pill-glider product-modal-size-glider"
                      style={{
                        transform: `translate3d(${sizeGlider.left}px, 0, 0)`,
                        width: `${sizeGlider.width}px`,
                        height: "calc(100% - 0.68rem)",
                        top: "0.34rem",
                      }}
                    />
                    {product.sizes.map((size, sIdx) => {
                      const isActive = size === selectedSize
                      return (
                        <button
                          key={size}
                          ref={(el) => {
                            sizeTabRefs.current[sIdx] = el
                          }}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          className={`size-option-btn ${isActive ? "active" : ""}`}
                          onClick={() => setSelectedSize(size)}
                        >
                          {size}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="product-modal-options-right">
                <ProductStarRating
                  productName={product.name}
                  productImage={product.image}
                  onSubmitted={(note) =>
                    setToastMessage(`Merci pour votre avis (${note}/5) ! Transmis à l'Atelier.`)
                  }
                />
              </div>
            </div>

            {/* Garanties Maison */}
            <div
              ref={guaranteesRef}
              className="product-modal-guarantees-row product-modal-stagger-item"
            >
              <div className="guarantee-pill">
                <CheckCircle2 size={14} />
                <span>Retouches incluses jusqu'au Jour J</span>
              </div>
              <div className="guarantee-pill">
                <CheckCircle2 size={14} />
                <span>Housse couture &amp; certificat inclus</span>
              </div>
            </div>

            {/* Action Principale : Commander ce modèle */}
            <div
              ref={actionsRef}
              className="product-modal-actions product-modal-actions-ext product-modal-stagger-item"
            >
              {(() => {
                const currentAuth = getAuthUser()
                const staffLocked = isStaffUser(currentAuth)
                return (
                  <button
                    type="button"
                    className="product-modal-add-cart-btn"
                    disabled={staffLocked}
                    style={staffLocked ? { opacity: 0.6, cursor: "not-allowed" } : undefined}
                    title={
                      staffLocked
                        ? `Mode Visite (${currentAuth ? roleLabelFr(currentAuth.role) : "Atelier"}) — Commande réservée aux clientes`
                        : undefined
                    }
                    onClick={() => {
                      if (!currentAuth) {
                        if (origin?.sourceEl) {
                          gsap.set(origin.sourceEl, {
                            autoAlpha: 1,
                            pointerEvents: "auto",
                            clearProps: "opacity,visibility,pointerEvents",
                          })
                        }
                        onClose()
                        openVisitorWelcomeModal({
                          reason: "order",
                          next: typeof window !== "undefined" ? window.location.pathname : "/catalog",
                          itemName: product.name,
                        })
                        return
                      }
                      if (staffLocked) return
                      const chosenColor =
                        product.colors[selectedColorIndex]?.name || "Sur-Mesure"
                      const chosenSize = selectedSize || product.sizes[0] || "Sur-Mesure"
                      if (onOrderModel) {
                        if (origin?.sourceEl) {
                          gsap.set(origin.sourceEl, {
                            autoAlpha: 1,
                            pointerEvents: "auto",
                            clearProps: "opacity,visibility,pointerEvents",
                          })
                        }
                        onOrderModel(product, chosenColor, chosenSize)
                        return
                      }
                      if (onAddToCart) {
                        onAddToCart(product, chosenColor, chosenSize)
                      }
                      setToastMessage(
                        `« ${product.name} » (${chosenColor}, ${chosenSize}) prête pour votre commande d'atelier.`
                      )
                    }}
                  >
                    <ShoppingBag size={16} style={{ marginRight: "8px", verticalAlign: "middle", flexShrink: 0 }} />
                    <span>
                      {staffLocked
                        ? `Mode Visite (${currentAuth ? roleLabelFr(currentAuth.role) : "Atelier"}) — Réservé aux clientes`
                        : "Commander"}
                    </span>
                  </button>
                )
              })()}
            </div>

            {/* Toast temporaire avec animation GSAP */}
            <CoutureToast
              variant="inline"
              message={toastMessage}
              onClose={() => setToastMessage(null)}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
