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
    id: "couture-robes-mariee",
    num: "01",
    title: "Couture Robes de Mariée",
    description:
      "Création complète de votre robe de mariée en atelier : esquisse exclusive, soie naturelle, dentelle de Calais et broderies main pensées pour sublimer votre Jour J.",
    code: "RM",
    metric: "Sur-Mesure",
    metaLabel: "NUPTIAL",
    image: "/couture/wedding1.webp",
    subject: "Robe Mariée",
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
    subject: "Sur-Mesure",
    icon: "scissors",
  },
  {
    id: "retouches-transformations",
    num: "03",
    title: "Retouches & Transformations",
    description:
      "Ajustements millimétrés, cintrage haute précision, reprise d'ourlets et métamorphose complète de la coupe : ajout de manches en dentelle, traîne amovible ou cape en mousseline.",
    code: "RT",
    metric: "Précis",
    metaLabel: "FINITION",
    image: "/couture/service-retouches.webp",
    subject: "Retouches",
    icon: "wand",
  },
  {
    id: "location-robes-mariees",
    num: "04",
    title: "Location Robes de Mariées",
    description:
      "Une sélection nuptiale d'exception disponible à la location : silhouettes de créateur préparées, pressées et ajustées en salon privé pour rayonner le Jour J.",
    code: "LOC",
    metric: "Salon",
    metaLabel: "LOCATION",
    image: "/couture/party-dress11.webp",
    subject: "Location",
    icon: "sparkles",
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

    const isMobile = window.innerWidth <= 900

    const ctx = gsap.context(() => {
      // 1. Entrée éditoriale soyeuse de l'en-tête & de l'ornement fil d'or
      const headerTl = gsap.timeline({
        scrollTrigger: {
          trigger: ".services-maison-header",
          start: isMobile ? "top 85%" : "top 86%",
          toggleActions: "play none none reverse",
          fastScrollEnd: !isMobile,
          invalidateOnRefresh: true,
        },
      })

      headerTl
        .fromTo(
          ".svc-title-lead",
          { opacity: 0, y: 28 },
          {
            opacity: 1,
            y: 0,
            duration: 0.95,
            ease: "expo.out",
            force3D: true,
          },
          0
        )
        .fromTo(
          ".services-maison-accent",
          { opacity: 0, y: 22, x: 10, rotation: -2.2, scale: 0.96 },
          {
            opacity: 1,
            y: 0,
            x: 0,
            rotation: 0,
            scale: 1,
            duration: 1.1,
            ease: "expo.out",
            force3D: true,
          },
          0.14
        )
        .fromTo(
          ".svc-ornament-icon",
          { opacity: 0, scale: 0.45, rotation: -14 },
          {
            opacity: 1,
            scale: 1,
            rotation: 0,
            duration: 0.78,
            ease: "back.out(1.6)",
            force3D: true,
          },
          0.24
        )
        .fromTo(
          ".svc-ornament-line",
          { scaleX: 0, opacity: 0 },
          {
            scaleX: 1,
            opacity: 1,
            duration: 0.92,
            ease: "expo.inOut",
            force3D: true,
          },
          0.26
        )

      // 2. Chorégraphie individuelle « Fil de Soie » sur chaque ligne de service
      const rows = gsap.utils.toArray<HTMLElement>(".svc-row", section)
      rows.forEach((row, idx) => {
        const hairline = row.querySelector(".svc-row-hairline")
        const titleBits = row.querySelectorAll(".svc-row-num, .svc-row-name")
        const desc = row.querySelector(".svc-row-desc")
        const cardAnchor = row.querySelector(".svc-card-anchor")
        const cardShell = row.querySelector(".svc-card-shell")
        const cardFloats = row.querySelectorAll(
          ".svc-card-float-tl, .svc-card-float-tr, .svc-card-float-bl, .svc-card-float-br"
        )
        const actionCol = row.querySelector(".svc-row-action-col")

        const rowTl = gsap.timeline({
          delay: idx === 0 && !isMobile ? 0.06 : 0,
          scrollTrigger: {
            trigger: row,
            start: isMobile ? "top 84%" : "top 89%",
            toggleActions: "play none none reverse",
            fastScrollEnd: !isMobile,
            invalidateOnRefresh: true,
          },
        })

        if (hairline) {
          rowTl.fromTo(
            hairline,
            { scaleX: 0, opacity: 0 },
            {
              scaleX: 1,
              opacity: 1,
              duration: 0.95,
              ease: "power3.inOut",
              force3D: true,
            },
            0
          )
        }

        if (titleBits.length > 0) {
          rowTl.fromTo(
            titleBits,
            { opacity: 0, x: -24 },
            {
              opacity: 1,
              x: 0,
              duration: 0.88,
              stagger: 0.08,
              ease: "expo.out",
              force3D: true,
            },
            0.06
          )
        }

        if (desc) {
          rowTl.fromTo(
            desc,
            { opacity: 0, y: 18 },
            {
              opacity: 1,
              y: 0,
              duration: 0.9,
              ease: "power3.out",
              force3D: true,
            },
            0.14
          )
        }

        if (cardAnchor) {
          rowTl.fromTo(
            cardAnchor,
            { opacity: 0, y: 26, x: isMobile ? 0 : 20, scale: 0.92, rotation: -3.5 },
            {
              opacity: 1,
              y: 0,
              x: 0,
              scale: 1,
              rotation: 0,
              duration: 1.02,
              ease: "expo.out",
              force3D: true,
            },
            0.16
          )
        }

        if (isMobile && cardShell) {
          rowTl.fromTo(
            cardShell,
            { scale: 0.86, rotation: -6 },
            {
              scale: 0.96,
              rotation: -3.5,
              duration: 0.85,
              ease: "power3.out",
              force3D: false,
            },
            0.2
          )
        }

        if (isMobile && cardFloats.length > 0) {
          rowTl.fromTo(
            cardFloats,
            { opacity: 0, scale: 0.7 },
            {
              opacity: 1,
              scale: 1,
              duration: 0.52,
              stagger: 0.05,
              ease: "back.out(1.5)",
              force3D: false,
            },
            0.34
          )
        }

        if (actionCol) {
          rowTl.fromTo(
            actionCol,
            { opacity: 0, scale: 0.78, x: 14 },
            {
              opacity: 1,
              scale: 1,
              x: 0,
              duration: 0.84,
              ease: "power3.out",
              force3D: true,
            },
            0.24
          )
        }
      })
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

  const handleRowClick = (idx: number, subject: string) => {
    if (window.innerWidth > 900) {
      onSelectService?.(subject)
      return
    }
    if (activeIndex === idx) {
      onSelectService?.(subject)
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
            <span className="svc-title-lead">La Maison propose</span>{" "}
            <span className="calligraphy-title-accent services-maison-accent">4 services</span>
          </h2>
          <div className="services-maison-ornament" aria-hidden="true">
            <span className="svc-ornament-line svc-ornament-line-left" />
            <span className="svc-ornament-icon">
              <ion-icon name="ribbon-outline"></ion-icon>
            </span>
            <span className="svc-ornament-line svc-ornament-line-right" />
          </div>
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
                onClick={() => handleRowClick(idx, service.subject)}
              >
                {/* Calque arrière-plan arrondi avec bande transparente animée 0% -> 100% */}
                <div className="svc-row-bg-clip" aria-hidden="true">
                  <span className="svc-row-sweep-band" />
                </div>

                {/* Fil de soie séparateur dessiné par GSAP à l'apparition */}
                <span className="svc-row-hairline" aria-hidden="true" />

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
