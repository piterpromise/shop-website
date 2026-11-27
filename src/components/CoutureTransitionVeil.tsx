import React from "react"

interface CoutureTransitionVeilProps {
  id: string
  initiallyVisible?: boolean
  statusText?: string
  counterValue?: number
  totalCount?: number
}

/**
 * Voile Haute Couture personnalisé pour la transition fluide (3 secondes)
 * entre le bouton "Explorer Tout le Catalogue" et la page dédiée au Catalogue.
 */
export default function CoutureTransitionVeil({
  id,
  initiallyVisible = false,
  statusText = "Ouverture du Salon Privé Haute Couture...",
  counterValue = 32,
  totalCount = 32,
}: CoutureTransitionVeilProps) {
  const formattedCount = String(counterValue).padStart(2, "0")
  const formattedTotal = String(totalCount).padStart(2, "0")

  return (
    <div
      id={id}
      className={`couture-page-veil-curtain ${
        initiallyVisible ? "is-initially-visible" : ""
      }`}
      aria-hidden="true"
    >
      {/* Halo lumineux et trame d'atelier en arrière-plan */}
      <div className="veil-ambient-glow" />
      <div className="veil-damask-pattern" />

      {/* Cadre architectural doré avec coins filigranés */}
      <div className="veil-atelier-frame">
        <span className="veil-corner veil-corner-tl" />
        <span className="veil-corner veil-corner-tr" />
        <span className="veil-corner veil-corner-bl" />
        <span className="veil-corner veil-corner-br" />
      </div>

      {/* Scène centrale du Voile */}
      <div className="veil-center-stage">
        {/* Médaillon / Emblème animé de la Maison */}
        <div className="veil-crest-wrap">
          <div className="veil-crest-ring-outer" />
          <div className="veil-crest-ring-inner" />
          <div className="veil-crest-core" style={{ overflow: "hidden", padding: 0 }}>
            <img
              src="/logo-maison-incandescence.png"
              alt="Logo Maison Incandescence"
              className="home-logo-img"
            />
          </div>
        </div>

        <p className="veil-eyebrow">MAISON INCANDESCENCE • YAOUNDÉ, CAMEROUN</p>

        <h2 className="veil-main-title">
          Catalogue <em>Haute Couture</em>
        </h2>

        <div className="veil-ornament-divider">
          <span className="veil-divider-line" />
          <span className="veil-divider-diamond">◇</span>
          <span className="veil-divider-line" />
        </div>

        <p className="veil-subtitle">
          Soie Naturelle de Côme • Dentelle de Calais-Caudry • Broderies Main
        </p>

        {/* Jauge de fil d'or synchronisée avec le bouton */}
        <div className="veil-progress-block">
          <div className="veil-progress-track">
            <div
              className="veil-progress-fill"
              style={{
                width: initiallyVisible ? "100%" : "0%",
              }}
            />
          </div>
          <div className="veil-progress-meta">
            <span className="veil-status-label">{statusText}</span>
            <span className="veil-counter-badge">
              <strong className="veil-counter-num">{formattedCount}</strong> /{" "}
              {formattedTotal} Silhouettes
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
