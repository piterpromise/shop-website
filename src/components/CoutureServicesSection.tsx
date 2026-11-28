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
    image: "/couture/wedding1.webp",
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
    image: "/couture/party-dress10.webp",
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
    image: "/couture/service-retouches.webp",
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
    image: "/couture/party-dress11.webp",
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
    const cardShell = rowEl.querySelector(".svc-card-shell")
    const chipTL = rowEl.querySelector(".svc-card-float-tl")
    const chipTR = rowEl.querySelector(".svc-card-float-tr")
    const chipBL = rowEl.querySelector(".svc-card-float-bl")
    const chipBR = rowEl.querySelector(".svc-card-float-br")

    const tl = gsap.timeline({ paused: true })

    // 1. Bande transparente balayant la ligne de 0% à 100% en largeur
    if (sweepBand) {
      tl.fromTo(
        sweepBand,
        { scaleX: 0, opacity: 0.9 },
        {
          scaleX: 1,
          opacity: 1,
          duration: 0.34,
          ease: "power3.inOut",
          force3D: true,
        },
        0
      )
    }

    // 2. Agrandissement net (vers scale 1 natif, zéro flou) de la photo inclinée déjà présente au repos
    if (cardShell) {
      tl.fromTo(
        cardShell,
        { scale: 0.52, rotation: -6.5, y: 0 },
        {
          scale: 1,
          rotation: -3.5,
          y: -4,
          duration: 0.44,
          ease: "power3.out",
          force3D: false,
        },
        0.22
      )
    }

    // 3. Constitution orchestrée par GSAP des éléments en débordement autour de la photo
    if (chipTL) {
      tl.fromTo(
        chipTL,
        { opacity: 0, x: -20, y: -8, scale: 0.55 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.36,
          ease: "back.out(1.7)",
          force3D: false,
        },
        0.34
      )
    }

    if (chipTR) {
      tl.fromTo(
        chipTR,
        { opacity: 0, x: 22, y: -8, scale: 0.55 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.36,
          ease: "back.out(1.7)",
          force3D: false,
        },
        0.38
      )
    }

    if (chipBL) {
      tl.fromTo(
        chipBL,
        { opacity: 0, x: -16, y: 12, scale: 0.65 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.34,
          ease: "back.out(1.5)",
          force3D: false,
        },
        0.42
      )
    }

    if (chipBR) {
      tl.fromTo(
        chipBR,
        { opacity: 0, x: 16, y: 12, scale: 0.65 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.34,
          ease: "back.out(1.5)",
          force3D: false,
        },
        0.46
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
      tl.timeScale(1.75).reverse()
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
        return <Scissors size={22} strokeWidth={1.75} />
      case "sparkles":
        return <Sparkles size={22} strokeWidth={1.75} />
      case "crown":
        return <Crown size={22} strokeWidth={1.75} />
      case "wand":
        return <Wand2 size={22} strokeWidth={1.75} />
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
            La Maison propose ces
            <br />
            <span className="calligraphy-title-accent services-maison-accent">Services</span>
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

                {/* Colonne 3 : Photo inclinée visible au repos, agrandie & constituée par GSAP au hover */}
                <div className="svc-card-anchor" aria-hidden="true">
                  <div className="svc-card-shell">
                    <div className="svc-card-photo-full">
                      <img
                        src={service.image}
                        alt={service.title}
                        loading="lazy"
                        decoding="async"
                      />
                    </div>

                    {/* Pastille icône débordant en haut à gauche */}
                    <div className="svc-card-float-tl">
                      {renderIcon(service.icon)}
                    </div>

                    {/* Tuile monogramme débordant en haut à droite */}
                    <div className="svc-card-float-tr">
                      <span>{service.code}</span>
                    </div>

                    {/* Étiquette couture débordant en bas à gauche */}
                    <div className="svc-card-float-bl">
                      <span>{service.metaLabel}</span>
                    </div>

                    {/* Capsule détail débordant en bas à droite */}
                    <div className="svc-card-float-br">
                      <span className="svc-br-dot" />
                      <span>{service.metric}</span>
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
