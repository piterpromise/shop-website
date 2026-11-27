import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import {
  X,
  Star,
  Sparkles,
  ShoppingBag,
  CalendarHeart,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Scissors,
  Layers,
} from "lucide-react";
import { type Product, getProductCoutureSpecs } from "@/data/catalog";
import { CoutureToast } from "@/components/CoutureToast";

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart?: (product: Product, color: string, size: string) => void;
  onBookFitting?: (product: Product) => void;
  bookedFittingIds?: number[];
  initialOrigin?: { left: number; top: number; width: number; height: number } | null;
}

export default function ProductDetailModal({
  product,
  onClose,
  onAddToCart,
  onBookFitting,
  bookedFittingIds = [],
  initialOrigin,
}: ProductDetailModalProps) {
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState("");
  const [zoomActive, setZoomActive] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const backdropRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const sizeTabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sizeNavRef = useRef<HTMLDivElement>(null);
  const [sizeGlider, setSizeGlider] = useState<{ left: number; width: number }>({ left: 0, width: 60 });

  // Reset local state on product change
  useEffect(() => {
    if (!product) return;
    setSelectedColorIndex(0);
    setSelectedSize(product.sizes[0] || "Sur-Mesure");
  }, [product]);

  // Size glider animation
  useEffect(() => {
    if (!product) return;
    const idx = product.sizes.indexOf(selectedSize);
    const activeIdx = idx >= 0 ? idx : 0;
    const btn = sizeTabRefs.current[activeIdx];
    const nav = sizeNavRef.current;
    if (btn && nav) {
      const bRect = btn.getBoundingClientRect();
      const nRect = nav.getBoundingClientRect();
      setSizeGlider({
        left: bRect.left - nRect.left,
        width: bRect.width,
      });
    }
  }, [selectedSize, product]);

  // GSAP Entrance & Exit animation
  useEffect(() => {
    if (!product) return;
    const backdrop = backdropRef.current;
    const card = cardRef.current;
    const img = imgRef.current;
    if (!backdrop || !card) return;

    // Lock body scroll
    document.body.style.overflow = "hidden";

    const ctx = gsap.context(() => {
      gsap.fromTo(
        backdrop,
        { opacity: 0 },
        { opacity: 1, duration: 0.45, ease: "power2.out" }
      );

      if (initialOrigin) {
        gsap.fromTo(
          card,
          {
            scale: 0.85,
            y: 40,
            opacity: 0,
            rotateX: 12,
            transformPerspective: 1000,
          },
          {
            scale: 1,
            y: 0,
            opacity: 1,
            rotateX: 0,
            duration: 0.55,
            ease: "power3.out",
          }
        );
      } else {
        gsap.fromTo(
          card,
          { scale: 0.9, y: 30, opacity: 0 },
          { scale: 1, y: 0, opacity: 1, duration: 0.5, ease: "power3.out" }
        );
      }

      if (img) {
        gsap.fromTo(img, { scale: 1.15 }, { scale: 1, duration: 0.8, ease: "power2.out" });
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
      ctx.revert();
    };
  }, [product]);

  const handleClose = () => {
    const backdrop = backdropRef.current;
    const card = cardRef.current;
    if (!backdrop || !card) {
      onClose();
      return;
    }

    gsap.to(card, {
      scale: 0.92,
      opacity: 0,
      y: 20,
      duration: 0.35,
      ease: "power2.in",
    });

    gsap.to(backdrop, {
      opacity: 0,
      duration: 0.35,
      ease: "power2.in",
      onComplete: onClose,
    });
  };

  if (!product) return null;

  const coutureSpecs = getProductCoutureSpecs(product);
  const isFittingBooked = bookedFittingIds.includes(product.id);

  const handleAdd = () => {
    const color = product.colors[selectedColorIndex]?.name || "Sur-Mesure";
    const size = selectedSize || product.sizes[0] || "Sur-Mesure";
    if (onAddToCart) onAddToCart(product, color, size);
    setToastMessage(`« ${product.name} » (${color}, ${size}) ajoutée à votre sélection couture.`);
  };

  const handleToggleFitting = () => {
    if (onBookFitting) onBookFitting(product);
    setToastMessage(
      isFittingBooked
        ? `Séance d'essayage privé retirée pour « ${product.name} ».`
        : `Essayage privé réservé en salon pour « ${product.name} ».`
    );
  };

  return (
    <div
      ref={backdropRef}
      className="product-modal-backdrop"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Détails de ${product.name}`}
    >
      <div
        ref={cardRef}
        className="product-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Floating Close Button */}
        <button
          type="button"
          className="product-modal-close"
          onClick={handleClose}
          aria-label="Fermer la vue détaillée"
        >
          <X size={20} />
        </button>

        {/* Colonne Image */}
        <div className={`product-modal-image-col product-modal-image-col-ext ${product.color}`}>
          {product.badge && <span className="product-modal-badge">{product.badge}</span>}
          <div
            className={`product-modal-image-wrap ${zoomActive ? "is-zoomed" : ""}`}
            onClick={() => setZoomActive((z) => !z)}
            title="Cliquer pour zoomer sur les broderies"
          >
            <img
              ref={imgRef}
              src={product.image}
              alt={product.name}
              className="product-modal-image"
            />
          </div>
          <span className="product-modal-zoom-hint">
            <Sparkles size={13} /> {zoomActive ? "Cliquer pour dézoomer" : "Cliquer pour examiner la matière"}
          </span>
        </div>

        {/* Colonne Détails & Sélection Haute Couture */}
        <div className="product-modal-details-col">
          <div className="product-modal-header">
            <div className="product-modal-meta">
              <span className="product-modal-category">{product.category}</span>
              <span className="product-modal-model-badge">Réf : {product.model}</span>
            </div>
            <h2 className="product-modal-title">{product.name}</h2>
            <div className="product-modal-price-rating">
              <span className="product-modal-price">{product.price}</span>
              <div className="product-modal-rating">
                <Star size={14} className="star-filled" />
                <span className="rating-score">{product.rating}</span>
                <span className="rating-count">({product.reviewsCount} avis d'atelier)</span>
              </div>
            </div>
          </div>

          <p className="product-modal-description">{product.longDescription || product.description}</p>

          {/* Grille de Spécifications Techniques Haute Couture */}
          <div className="couture-specs-grid">
            <div className="spec-card">
              <span className="spec-icon"><Scissors size={14} /></span>
              <span className="spec-label">Étoffe noble</span>
              <strong className="spec-val">{coutureSpecs.fabric}</strong>
            </div>
            <div className="spec-card">
              <span className="spec-icon"><Clock size={14} /></span>
              <span className="spec-label">Façon Main</span>
              <strong className="spec-val">{coutureSpecs.craftHours}</strong>
            </div>
            <div className="spec-card">
              <span className="spec-icon"><Layers size={14} /></span>
              <span className="spec-label">Essayages privés</span>
              <strong className="spec-val">{coutureSpecs.fittings}</strong>
            </div>
            <div className="spec-card">
              <span className="spec-icon"><ShieldCheck size={14} /></span>
              <span className="spec-label">Délai d'Atelier</span>
              <strong className="spec-val">{coutureSpecs.leadTime}</strong>
            </div>
          </div>

          {/* Sélection des Teintes d'Étoffe */}
          {product.colors && product.colors.length > 0 && (
            <div className="product-modal-section">
              <label className="product-modal-label">
                Nuancier d'Atelier : <strong>{product.colors[selectedColorIndex]?.name}</strong>
              </label>
              <div className="product-modal-colors">
                {product.colors.map((color, idx) => (
                  <button
                    key={color.name}
                    type="button"
                    className={`product-color-btn ${idx === selectedColorIndex ? "active" : ""}`}
                    onClick={() => setSelectedColorIndex(idx)}
                    title={color.name}
                    aria-label={color.name}
                  >
                    <span className="color-swatch" style={{ backgroundColor: color.hex }} />
                    <span className="color-name">{color.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Sélection des Mesures / Tailles avec Glider fluide */}
          {product.sizes && product.sizes.length > 0 && (
            <div className="product-modal-section">
              <label className="product-modal-label">
                Mesures &amp; Patronage : <strong>{selectedSize}</strong>
              </label>
              <div ref={sizeNavRef} className="product-sizes-glider-track">
                <span
                  className="product-sizes-glider-pill"
                  style={{
                    transform: `translateX(${sizeGlider.left}px)`,
                    width: `${sizeGlider.width}px`,
                  }}
                  aria-hidden="true"
                />
                {product.sizes.map((size, sIdx) => (
                  <button
                    key={size}
                    ref={(el) => { sizeTabRefs.current[sIdx] = el; }}
                    type="button"
                    className={`product-size-tab ${size === selectedSize ? "active" : ""}`}
                    onClick={() => setSelectedSize(size)}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Boutons d'Action Principaux */}
          <div className="product-modal-actions">
            <button
              type="button"
              className="btn-modal-add-cart"
              onClick={handleAdd}
            >
              <ShoppingBag size={17} />
              <span>Ajouter à ma sélection • {product.price}</span>
            </button>

            <button
              type="button"
              className={`btn-modal-fitting ${isFittingBooked ? "is-booked" : ""}`}
              onClick={handleToggleFitting}
            >
              {isFittingBooked ? (
                <>
                  <CheckCircle2 size={17} />
                  <span>Essayage Privé Réservé</span>
                </>
              ) : (
                <>
                  <CalendarHeart size={17} />
                  <span>Réserver un Essayage Privé</span>
                </>
              )}
            </button>
          </div>

          {/* Notification Toast locale avec animation GSAP */}
          <CoutureToast
            variant="inline"
            message={toastMessage}
            onClose={() => setToastMessage(null)}
          />
        </div>
      </div>
    </div>
  );
}
