import React, { useEffect, useRef, useState } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { ArrowUpRight, Crown, Scissors, Sparkles, Wand2 } from "lucide-react"
import "./CoutureServicesSection.css"

gsap.registerPlugin(ScrollTrigger)

interface ServiceItem {
  id: string
  num: string
  title: string
  description: string
  code: string
  metric: string
  metaLabel: string
  image: string
  subject: string
  icon: "scissors" | "sparkles" | "crown" | "wand"
}

const SERVICES_LIST: ServiceItem[] = [
  {
    id: "location-robes-mariee",
    num: "01",
    title: "Location Robes de Mariée",
    description:
      "Une sélection nuptiale d'exception disponible à la location : silhouettes en soie et dentelle de Calais, préparées et ajustées pour sublimer votre Jour J.",
    code: "LOC",
    metric: "Salon",
    metaLabel: "NUPTIAL",
    image: "/couture/wedding13.webp",
    subject: "Robe de Mariée Sur-Mesure",
    icon: "crown",
  },
  {
    id: "couture-sur-mesure",
    num: "02",
    title: "Couture Sur-Mesure",
    description:
      "De la feuille blanche jusqu'au tombé parfait : patronage individuel en 28 points, étoffes nobles choisies en atelier et essayages privés dédiés.",
    code: "SM",
    metric: "28 pts",
    metaLabel: "PATRONAGE",
    image: "/couture/other-robes18.webp",
    subject: "Robe de Mariée Sur-Mesure",
    icon: "scissors",
  },
  {
    id: "retouches",
    num: "03",
    title: "Retouches",
    description:
      "Ajustements millimétrés, cintrage haute précision, reprise d'ourlets roulottés main et maintien du buste pour un tombé irréprochable.",
    code: "RT",
    metric: "Précis",
    metaLabel: "FINITION",
    image: "/couture/other-robes20.webp",
    subject: "Retouche & Essayage Privé",
    icon: "sparkles",
  },
  {
    id: "transformation",
    num: "04",
    title: "Transformation",
    description:
      "Réinventez une robe chère à votre cœur : ajout de manches en dentelle, traîne amovible, cape en mousseline et métamorphose complète de la coupe.",
    code: "TR",
    metric: "Atelier",
    metaLabel: "CRÉATION",
    image: "/couture/party-dress25.webp",
    subject: "Retouche & Essayage Privé",
    icon: "wand",
  },
]

interface CoutureServicesSectionProps {
  onSelectService?: (subject: string) => void
}

export default function CoutureServicesSection({
  onSelectService,
}: CoutureServicesSectionProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const rowRefs = useRef<(HTMLDivElement | null)[]>([])
  const timelinesRef = useRef<Map<number, gsap.core.Timeline>>(new Map())
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".services-maison-header",
        { opacity: 0, y: 28 },
        {
          opacity: 1,
          y: 0,
          duration: 0.72,
          ease: "power3.out",
          force3D: true,
          scrollTrigger: {
            trigger: section,
            start: "top 84%",
            end: "bottom 14%",
            toggleActions: "play reverse play reverse",
            fastScrollEnd: true,
          },
        }
      )

      const rows = section.querySelectorAll(".svc-row")
      if (rows.length > 0) {
        gsap.fromTo(
          rows,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.09,
            ease: "power3.out",
            force3D: true,
            scrollTrigger: {
              trigger: section,
              start: "top 78%",
              end: "bottom 12%",
              toggleActions: "play reverse play reverse",
              fastScrollEnd: true,
            },
          }
        )
      }
    }, section)

    return () => {
      timelinesRef.current.forEach((tl) => tl.kill())
      timelinesRef.current.clear()
      ctx.revert()
    }
  }, [])

  const getOrCreateTimeline = (idx: number): gsap.core.Timeline | null => {
    const existing = timelinesRef.current.get(idx)
    if (existing) return existing

    const rowEl = rowRefs.current[idx]
    if (!rowEl) return null

    const sweepBand = rowEl.querySelector(".svc-row-sweep-band")
    const cardWrap = rowEl.querySelector(".svc-hover-card")
    const cardShell = rowEl.querySelector(".svc-card-shell")
    const cardLines = rowEl.querySelectorAll(".svc-card-line-item")
    const cardPhotoSlab = rowEl.querySelector(".svc-card-hero-slab")
    const chipTL = rowEl.querySelector(".svc-card-float-tl")
    const chipTR = rowEl.querySelector(".svc-card-float-tr")
    const chipBR = rowEl.querySelector(".svc-card-float-br")

    const tl = gsap.timeline({ paused: true })

    // 1. Bande transparente balayant la ligne de 0% à 100% en largeur (GPU scaleX)
    if (sweepBand) {
      tl.fromTo(
        sweepBand,
        { scaleX: 0, opacity: 0.9 },
        {
          scaleX: 1,
          opacity: 1,
          duration: 0.36,
          ease: "power3.inOut",
          force3D: true,
        },
        0
      )
    }

    // 2. Constitution orchestrée par GSAP de la carte flottante à débordements
    if (cardWrap) {
      tl.set(cardWrap, { autoAlpha: 1 }, 0.24)
    }

    if (cardShell) {
      tl.fromTo(
        cardShell,
        { opacity: 0, y: 18, scale: 0.88, rotation: -8 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          rotation: -4.5,
          duration: 0.38,
          ease: "power3.out",
          force3D: true,
        },
        0.26
      )
    }

    if (cardLines.length > 0) {
      tl.fromTo(
        cardLines,
        { opacity: 0, x: -10 },
        {
          opacity: 1,
          x: 0,
          duration: 0.28,
          stagger: 0.045,
          ease: "power2.out",
          force3D: true,
        },
        0.38
      )
    }

    if (cardPhotoSlab) {
      tl.fromTo(
        cardPhotoSlab,
        { opacity: 0, y: 24, scale: 0.88 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.42,
          ease: "back.out(1.45)",
          force3D: true,
        },
        0.34
      )
    }

    if (chipTL) {
      tl.fromTo(
        chipTL,
        { opacity: 0, x: -18, y: -6, scale: 0.55 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.36,
          ease: "back.out(1.8)",
          force3D: true,
        },
        0.42
      )
    }

    if (chipTR) {
      tl.fromTo(
        chipTR,
        { opacity: 0, x: 20, y: -6, scale: 0.55 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.36,
          ease: "back.out(1.8)",
          force3D: true,
        },
        0.45
      )
    }

    if (chipBR) {
      tl.fromTo(
        chipBR,
        { opacity: 0, x: 14, y: 12, scale: 0.7 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.34,
          ease: "power3.out",
          force3D: true,
        },
        0.5
      )
    }

    timelinesRef.current.set(idx, tl)
    return tl
  }

  const handleRowEnter = (idx: number) => {
    setActiveIndex(idx)
    const tl = getOrCreateTimeline(idx)
    if (tl) {
      tl.timeScale(1).play()
    }
  }

  const handleRowLeave = (idx: number) => {
    setActiveIndex((prev) => (prev === idx ? null : prev))
    const tl = timelinesRef.current.get(idx)
    if (tl) {
      tl.timeScale(1.85).reverse()
    }
  }

  const handleMobileTap = (idx: number) => {
    if (window.innerWidth > 900) return
    if (activeIndex === idx) {
      handleRowLeave(idx)
      return
    }
    if (activeIndex !== null) {
      handleRowLeave(activeIndex)
    }
    handleRowEnter(idx)
  }

  const renderIcon = (kind: ServiceItem["icon"]) => {
    switch (kind) {
      case "scissors":
        return <Scissors size={18} strokeWidth={1.75} />
      case "sparkles":
        return <Sparkles size={18} strokeWidth={1.75} />
      case "crown":
        return <Crown size={18} strokeWidth={1.75} />
      case "wand":
        return <Wand2 size={18} strokeWidth={1.75} />
    }
  }

  return (
    <section
      ref={sectionRef}
      id="services-maison"
      className="services-maison-section"
      aria-label="Services Haute Couture de la Maison"
    >
      <div className="services-maison-inner">
        <header className="services-maison-header">
          <h2 className="services-maison-title">
            LA MAISON PROPOSE CES
            <br />
            <em>Services</em>
          </h2>
        </header>

        <div className="services-maison-list" role="list">
          {SERVICES_LIST.map((service, idx) => {
            const isHovered = activeIndex === idx
            return (
              <div
                key={service.id}
                ref={(el) => {
                  rowRefs.current[idx] = el
                }}
                role="listitem"
                className={`svc-row ${isHovered ? "is-hovered" : ""}`}
                onMouseEnter={() => handleRowEnter(idx)}
                onMouseLeave={() => handleRowLeave(idx)}
                onClick={() => handleMobileTap(idx)}
              >
                {/* Calque arrière-plan arrondi avec bande transparente animée 0% -> 100% */}
                <div className="svc-row-bg-clip" aria-hidden="true">
                  <span className="svc-row-sweep-band" />
                </div>

                {/* Colonne 1 : Index & Titre */}
                <div className="svc-row-title-col">
                  <span className="svc-row-num">{service.num}</span>
                  <h3 className="svc-row-name">{service.title}</h3>
                </div>

                {/* Colonne 2 : Description éditoriale */}
                <p className="svc-row-desc">{service.description}</p>

                {/* Colonne 3 : Zone d'ancrage de la carte GSAP à débordements */}
                <div className="svc-card-anchor" aria-hidden="true">
                  <div className="svc-hover-card">
                    <div className="svc-card-shell">
                      {/* Barre de tête minimaliste de la carte */}
                      <div className="svc-card-topbar">
                        <span className="svc-card-dot" />
                        <span className="svc-card-topbar-label">
                          ATELIER · {service.num}
                        </span>
                      </div>

                      {/* Colonne gauche interne (lignes éditoriales & étiquette) */}
                      <div className="svc-card-left-spec">
                        <span className="svc-card-line-item svc-line-short" />
                        <span className="svc-card-line-item svc-line-mid" />
                        <span className="svc-card-line-item svc-line-long" />
                        <div className="svc-card-line-item svc-card-mini-box">
                          <span>{service.metaLabel}</span>
                        </div>
                      </div>

                      {/* Carte photo centrale débordant en haut et en bas */}
                      <div className="svc-card-hero-slab">
                        <img
                          src={service.image}
                          alt=""
                          loading="lazy"
                          decoding="async"
                        />
                        <span className="svc-slab-mark">✦</span>
                      </div>

                      {/* Pastille icône débordant à gauche */}
                      <div className="svc-card-float-tl">
                        {renderIcon(service.icon)}
                      </div>

                      {/* Tuile monogramme débordant à droite */}
                      <div className="svc-card-float-tr">
                        <span>{service.code}</span>
                      </div>

                      {/* Capsule détail débordant en bas à droite */}
                      <div className="svc-card-float-br">
                        <span className="svc-br-dot" />
                        <span>{service.metric}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Colonne 4 : Bouton flèche circulaire */}
                <div className="svc-row-action-col">
                  <button
                    type="button"
                    className="svc-row-arrow-btn"
                    aria-label={`Demander le service ${service.title}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelectService?.(service.subject)
                    }}
                  >
                    <ArrowUpRight size={19} strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
