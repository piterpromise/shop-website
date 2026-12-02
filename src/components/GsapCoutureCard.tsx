import React, { useRef, useEffect, useCallback } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { ShoppingBag } from "lucide-react"
import type { Product } from "@/data/catalog"

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger)
}

interface GsapCoutureCardProps {
  product: Product
  index: number
  ready?: boolean
  onOpenModal: (product: Product, e: React.MouseEvent<HTMLElement>) => void
  onAddToCart?: (product: Product, e: React.MouseEvent<HTMLElement>) => void
}

/**
 * Composant GSAP Haute Couture — Optimisé GPU (translate3d + opacity uniquement) :
 * - Effet d'apparition fluide de haut en bas (cadre, image et badge)
 * - ScrollTrigger calibré (play reverse play reverse) avec fastScrollEnd pour 0 ralentissement
 * - Se déclenche uniquement lorsque ready === true (une fois le rideau terminé)
 */
export default function GsapCoutureCard({
  product,
  index,
  ready = true,
  onOpenModal,
  onAddToCart,
}: GsapCoutureCardProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const badgeRef = useRef<HTMLSpanElement>(null)

  const hoverScaleToRef = useRef<gsap.QuickToFunc | null>(null)
  const hoverYToRef = useRef<gsap.QuickToFunc | null>(null)

  useEffect(() => {
    const cardEl = cardRef.current
    const containerEl = containerRef.current
    const imgEl = imgRef.current
    const badgeEl = badgeRef.current
    if (!cardEl || !containerEl) return

    const isCompact = window.innerWidth <= 768
    const colStagger = isCompact ? (index % 2) * 0.05 : (index % 4) * 0.06

    // Tant que le rideau de transition n'a pas fini, maintenir les cartes en position initiale (invisibles)
    if (!ready) {
      gsap.set(containerEl, {
        opacity: 0,
        y: isCompact ? 42 : -38,
        scale: isCompact ? 0.95 : 1,
        force3D: true,
      })
      if (imgEl) {
        gsap.set(imgEl, {
          yPercent: isCompact ? 8 : -10,
          scale: isCompact ? 1.08 : 1.06,
          force3D: true,
        })
      }
      if (badgeEl) {
        gsap.set(badgeEl, {
          opacity: 0,
          y: isCompact ? 10 : -10,
          force3D: true,
        })
      }
      return
    }

    if (imgEl) {
      hoverScaleToRef.current = gsap.quickTo(imgEl, "scale", {
        duration: 0.38,
        ease: "power2.out",
      })
      hoverYToRef.current = gsap.quickTo(imgEl, "y", {
        duration: 0.38,
        ease: "power2.out",
      })
    }

    const tl = gsap.timeline({
      defaults: {
        force3D: true,
      },
      scrollTrigger: {
        trigger: cardEl,
        start: isCompact ? "top 85%" : "top 88%",
        end: "bottom 10%",
        toggleActions: isCompact ? "play none none reverse" : "play reverse play reverse",
        fastScrollEnd: !isCompact,
        invalidateOnRefresh: true,
      },
    })

    // 1. Entrée fluide du conteneur (montée élégante sur mobile, descente sur desktop — 100% GPU)
    tl.fromTo(
      containerEl,
      {
        opacity: 0,
        y: isCompact ? 42 : -38,
        scale: isCompact ? 0.95 : 1,
      },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: isCompact ? 0.62 : 0.65,
        delay: colStagger,
        ease: "power3.out",
      },
      0
    )

    // 2. Glissement interne de l'image dans le cadre arrondi (overflow: hidden)
    if (imgEl) {
      tl.fromTo(
        imgEl,
        {
          yPercent: isCompact ? 8 : -10,
          scale: isCompact ? 1.08 : 1.06,
        },
        {
          yPercent: 0,
          scale: 1,
          duration: isCompact ? 0.68 : 0.74,
          delay: colStagger,
          ease: "power3.out",
        },
        0
      )
    }

    // 3. Apparition douce du badge
    if (badgeEl) {
      tl.fromTo(
        badgeEl,
        { opacity: 0, y: isCompact ? 10 : -10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          delay: colStagger + 0.08,
          ease: "power2.out",
        },
        0
      )
    }

    return () => {
      if (tl.scrollTrigger) tl.scrollTrigger.kill()
      tl.kill()
    }
  }, [index, product.id, ready])

  const handleMouseEnter = useCallback(() => {
    hoverScaleToRef.current?.(1.06)
    hoverYToRef.current?.(-5)
  }, [])

  const handleMouseLeave = useCallback(() => {
    hoverScaleToRef.current?.(1)
    hoverYToRef.current?.(0)
  }, [])

  return (
    <div
      ref={cardRef}
      className="product-card couture-gsap-card"
      onClick={(e) => onOpenModal(product, e)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onOpenModal(product, e as unknown as React.MouseEvent<HTMLElement>)
        }
      }}
      aria-label={`Découvrir ${product.name} - ${product.price}`}
    >
      <div
        ref={containerRef}
        className={`product-image-container ${product.color}`}
      >
        {/* Badge Haute Couture */}
        {product.badge && (
          <span ref={badgeRef} className="product-badge">
            {product.badge}
          </span>
        )}

        {/* Image de la création Haute Couture (décodage asynchrone pour fluidité maximale) */}
        <img
          ref={imgRef}
          src={product.image}
          alt={product.name}
          className="product-image"
          loading="lazy"
          decoding="async"
        />

        {/* Gradient Overlay et Informations de la Robe */}
        <div className="product-image-overlay">
          <div className="product-overlay-info">
            <p className="product-overlay-category">{product.category}</p>
            <h3 className="product-overlay-name">{product.name}</h3>
            <p className="product-overlay-price">{product.price}</p>
          </div>
        </div>

        {/* Bouton d'Action Rapide (Panier) */}
        <button
          type="button"
          className="product-add-btn"
          onClick={(e) => {
            e.stopPropagation()
            if (onAddToCart) {
              onAddToCart(product, e)
            } else {
              onOpenModal(product, e)
            }
          }}
          title="Ajouter à ma sélection"
          aria-label="Ajouter à ma sélection"
        >
          <ShoppingBag size={20} />
        </button>
      </div>
    </div>
  )
}
