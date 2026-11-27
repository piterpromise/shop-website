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

  // Animation d'entrée GSAP non conventionnelle (Dépliement 3D + Masque d'Étoffe)
  useEffect(() => {
    const card = cardRef.current;
    const img = imgRef.current;
    if (!card) return;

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
      }
    );

    if (img) {
      gsap.fromTo(
        img,
        { scale: 1.25, filter: "brightness(0.9)" },
        { scale: 1, filter: "brightness(1)", duration: 1.2, ease: "power2.out", delay: (index % 8) * 0.055 }
      );
    }
  }, [index, product.id]);

  // Effet d'inclinaison magnétique 3D & miroitement spéculaire au mouvement de la souris
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = cardRef.current;
    const inner = innerRef.current;
    const sheen = sheenRef.current;
    const img = imgRef.current;
    if (!card || !inner) return;

    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const px = x / rect.width; // 0 à 1
    const py = y / rect.height; // 0 à 1

    const rotX = (py - 0.5) * -14;
    const rotY = (px - 0.5) * 14;

    gsap.to(inner, {
      rotateX: rotX,
      rotateY: rotY,
      transformPerspective: 1000,
      duration: 0.35,
      ease: "power2.out",
    });

    if (img) {
      gsap.to(img, {
        x: (px - 0.5) * -12,
        y: (py - 0.5) * -12,
        scale: 1.05,
        duration: 0.4,
        ease: "power2.out",
      });
    }

    if (sheen) {
      gsap.to(sheen, {
        opacity: 0.45,
        background: `radial-gradient(circle at ${px * 100}% ${py * 100}%, rgba(255,255,255,0.45) 0%, rgba(216,200,184,0.15) 35%, transparent 70%)`,
        duration: 0.2,
      });
    }
  };

  const handleMouseLeave = () => {
    const inner = innerRef.current;
    const sheen = sheenRef.current;
    const img = imgRef.current;
    if (!inner) return;

    gsap.to(inner, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.7,
      ease: "power3.out",
    });

    if (img) {
      gsap.to(img, {
        x: 0,
        y: 0,
        scale: 1,
        duration: 0.7,
        ease: "power3.out",
      });
    }

    if (sheen) {
      gsap.to(sheen, {
        opacity: 0,
        duration: 0.5,
        ease: "power2.out",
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
