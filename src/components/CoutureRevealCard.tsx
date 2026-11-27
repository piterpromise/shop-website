import React, { useRef, useEffect } from "react";
import gsap from "gsap";
import { ShoppingBag, Eye, Sparkles } from "lucide-react";
import type { Product } from "@/data/catalog";

interface CoutureRevealCardProps {
  product: Product;
  index: number;
  onOpenModal: (product: Product, e: React.MouseEvent<HTMLElement>) => void;
  onAddToCart?: (product: Product, e: React.MouseEvent<HTMLElement>) => void;
}

/**
 * Composant GSAP Haute Couture non-conventionnel :
 * - Dépliement 3D façon étoffe déroulée
 * - Inclinaison gyroscopique magnétique (3D Magnetic Tilt) au survol
 * - Miroitement de soie spéculaire réactif à la lumière du pointeur
 * - Dézoom de l'image de robe en parallaxe
 */
export default function CoutureRevealCard({
  product,
  index,
  onOpenModal,
  onAddToCart,
}: CoutureRevealCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const tiltRafRef = useRef<number | null>(null);
  const rotXToRef = useRef<gsap.QuickToFunc | null>(null);
  const rotYToRef = useRef<gsap.QuickToFunc | null>(null);
  const imgXToRef = useRef<gsap.QuickToFunc | null>(null);
  const imgYToRef = useRef<gsap.QuickToFunc | null>(null);
  const imgScaleToRef = useRef<gsap.QuickToFunc | null>(null);

  // Animation d'entrée GSAP non conventionnelle (Dépliement 3D + Masque d'Étoffe) + quickTo GPU
  useEffect(() => {
    const card = cardRef.current;
    const inner = innerRef.current;
    const img = imgRef.current;
    if (!card) return;

    if (inner) {
      gsap.set(inner, { transformPerspective: 1000, force3D: true });
      rotXToRef.current = gsap.quickTo(inner, "rotateX", { duration: 0.35, ease: "power2.out" });
      rotYToRef.current = gsap.quickTo(inner, "rotateY", { duration: 0.35, ease: "power2.out" });
    }
    if (img) {
      imgXToRef.current = gsap.quickTo(img, "x", { duration: 0.38, ease: "power2.out" });
      imgYToRef.current = gsap.quickTo(img, "y", { duration: 0.38, ease: "power2.out" });
      imgScaleToRef.current = gsap.quickTo(img, "scale", { duration: 0.38, ease: "power2.out" });
    }

    // Calcul de l'angle 3D initial en éventail selon la colonne
    const colOffset = ((index % 4) - 1.5) * 8; // -12deg à +12deg

    gsap.fromTo(
      card,
      {
        opacity: 0,
        y: 65,
        rotateX: 18,
        rotateY: colOffset,
        scale: 0.92,
        transformPerspective: 1200,
        clipPath: "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)",
        force3D: true,
      },
      {
        opacity: 1,
        y: 0,
        rotateX: 0,
        rotateY: 0,
        scale: 1,
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
        duration: 0.95,
        ease: "power3.out",
        delay: (index % 8) * 0.055,
        clearProps: "clipPath",
        force3D: true,
      }
    );

    if (img) {
      gsap.fromTo(
        img,
        { scale: 1.25, filter: "brightness(0.9)", force3D: true },
        { scale: 1, filter: "brightness(1)", duration: 1.2, ease: "power2.out", delay: (index % 8) * 0.055, force3D: true }
      );
    }

    return () => {
      if (tiltRafRef.current !== null) cancelAnimationFrame(tiltRafRef.current);
    };
  }, [index, product.id]);

  // Effet d'inclinaison magnétique 3D & miroitement spéculaire au mouvement de la souris (throttlé rAF + quickTo)
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (tiltRafRef.current !== null) return;

    tiltRafRef.current = requestAnimationFrame(() => {
      tiltRafRef.current = null;
      const card = cardRef.current;
      const sheen = sheenRef.current;
      if (!card) return;

      const rect = card.getBoundingClientRect();
      const px = (clientX - rect.left) / rect.width;
      const py = (clientY - rect.top) / rect.height;

      rotXToRef.current?.((py - 0.5) * -14);
      rotYToRef.current?.((px - 0.5) * 14);
      imgXToRef.current?.((px - 0.5) * -12);
      imgYToRef.current?.((py - 0.5) * -12);
      imgScaleToRef.current?.(1.05);

      if (sheen) {
        sheen.style.opacity = "0.45";
        sheen.style.background = `radial-gradient(circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255,255,255,0.45) 0%, rgba(216,200,184,0.15) 35%, transparent 70%)`;
      }
    });
  };

  const handleMouseLeave = () => {
    if (tiltRafRef.current !== null) {
      cancelAnimationFrame(tiltRafRef.current);
      tiltRafRef.current = null;
    }
    const sheen = sheenRef.current;

    rotXToRef.current?.(0);
    rotYToRef.current?.(0);
    imgXToRef.current?.(0);
    imgYToRef.current?.(0);
    imgScaleToRef.current?.(1);

    if (sheen) {
      gsap.to(sheen, {
        opacity: 0,
        duration: 0.5,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
  };

  return (
    <div
      ref={cardRef}
      className="product-card couture-gsap-card"
      onClick={(e) => onOpenModal(product, e)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onOpenModal(product, e as unknown as React.MouseEvent<HTMLElement>)}
      aria-label={`Découvrir ${product.name}`}
    >
      <div ref={innerRef} className="couture-card-inner">
        <div className={`product-image-container ${product.color}`}>
          {/* Badge Haute Couture */}
          {product.badge && <span className="product-badge">{product.badge}</span>}

          {/* Miroitement spéculaire façon soie satinée */}
          <div ref={sheenRef} className="couture-sheen" aria-hidden="true" />

          {/* Image de la création */}
          <img
            ref={imgRef}
            src={product.image}
            alt={product.name}
            className="product-image"
            loading="lazy"
          />

          {/* Overlay avec informations & typographie */}
          <div className="product-image-overlay">
            <div className="product-overlay-info">
              <p className="product-overlay-category">{product.category}</p>
              <h3 className="product-overlay-name">{product.name}</h3>
              <p className="product-overlay-price">{product.price}</p>
            </div>
          </div>

          {/* Boutons d'action rapides */}
          <div className="product-card-actions-group">
            <button
              type="button"
              className="product-add-btn"
              onClick={(e) => {
                e.stopPropagation();
                if (onAddToCart) onAddToCart(product, e);
                else onOpenModal(product, e);
              }}
              title="Ajouter à ma sélection"
              aria-label="Ajouter à ma sélection"
            >
              <ShoppingBag size={18} />
            </button>
            <button
              type="button"
              className="product-view-btn"
              onClick={(e) => {
                e.stopPropagation();
                onOpenModal(product, e);
              }}
              title="Consulter les détails haute couture"
              aria-label="Consulter les détails"
            >
              <Eye size={17} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
