import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { SplitText } from "gsap/SplitText"
import { CustomEase } from "gsap/CustomEase"
import { ArrowUpRight, ChevronLeft, ChevronRight, Plus, X } from "lucide-react"
import "./CoutureCinemaHero.css"

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase)

// Courbes haute couture personnalisées via GSAP CustomEase
CustomEase.create("coutureSilk", "0.22, 1, 0.36, 1")
CustomEase.create("coutureExpand", "0.76, 0, 0.24, 1")

export interface CoutureHeroSlide {
  name: string
  keyword: string
  image: string
  cutoutImage: string
  wordColor?: string
  wordShadow?: string
  desc: string
  bg: string
  accentLight: string
  accentGlow: string
  contrastText: string
  paletteLabel: string
}

interface CoutureCinemaHeroProps {
  slides: CoutureHeroSlide[]
  activeIndex: number
  onChangeIndex: (index: number) => void
  onPrimaryCta: () => void
}

type SlideDirection = "init" | "next" | "prev"

const AUTOPLAY_DURATION = 7.5
const TRANSITION_MS = 820

export default function CoutureCinemaHero({
  slides,
  activeIndex,
  onChangeIndex,
  onPrimaryCta,
}: CoutureCinemaHeroProps) {
  const total = slides.length
  const activeSlide = slides[activeIndex]

  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const wordLayerRef = useRef<HTMLDivElement>(null)
  const giantWordRef = useRef<HTMLHeadingElement>(null)
  const fgLayerRef = useRef<HTMLDivElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const progressFillRef = useRef<HTMLSpanElement>(null)
  const storyWrapRef = useRef<HTMLDivElement>(null)
  const storyPopoverRef = useRef<HTMLDivElement>(null)

  // Synchronisation parallax entre la photo active (slot 1) et son détourage avant-plan
  const portraitSyncRefs = useRef<(HTMLDivElement | null)[]>([])
  const scrollProgressRef = useRef<number>(0)

  const [direction, setDirection] = useState<SlideDirection>("init")
  const [wrappingIndices, setWrappingIndices] = useState<number[]>([])
  const [isStoryOpen, setIsStoryOpen] = useState<boolean>(false)
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false)
  const [isWordHidden, setIsWordHidden] = useState<boolean>(false)

  const isTransitioningRef = useRef<boolean>(false)
  const isHoveredRef = useRef<boolean>(false)
  const isStoryOpenRef = useRef<boolean>(false)
  const hasMountedRef = useRef<boolean>(false)
  const activeIndexRef = useRef<number>(activeIndex)
  const splitInstanceRef = useRef<SplitText | null>(null)
  const autoplayTweenRef = useRef<gsap.core.Tween | null>(null)
  const revealTlRef = useRef<gsap.core.Timeline | null>(null)
  const transitionTimerRef = useRef<number | null>(null)
  const revealDelayTimerRef = useRef<number | null>(null)

  activeIndexRef.current = activeIndex
  isStoryOpenRef.current = isStoryOpen

  // Préchargement complet des 5 originaux HD + 5 détourages alpha pour 0 latence
  useEffect(() => {
    slides.forEach((slide) => {
      ;[slide.image, slide.cutoutImage].forEach((src) => {
        const img = new Image()
        img.src = src
        img.decode?.().catch(() => {})
      })
    })
  }, [slides])

  // Fermeture fluide du panneau descriptif ("En savoir plus")
  const closeStory = useCallback(() => {
    const pop = storyPopoverRef.current
    if (!pop || !isStoryOpenRef.current) {
      setIsStoryOpen(false)
      return
    }
    gsap.killTweensOf(pop)
    gsap.to(pop, {
      opacity: 0,
      y: 12,
      scale: 0.95,
      duration: 0.28,
      ease: "power2.in",
      force3D: true,
      onComplete: () => {
        gsap.set(pop, { display: "none", pointerEvents: "none" })
        setIsStoryOpen(false)
      },
    })
  }, [])

  const openStory = useCallback(() => {
    const pop = storyPopoverRef.current
    setIsStoryOpen(true)
    if (!pop) return

    gsap.killTweensOf(pop)
    gsap.set(pop, { display: "block", pointerEvents: "auto" })
    gsap.fromTo(
      pop,
      { opacity: 0, y: 18, scale: 0.94 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.44,
        ease: "coutureSilk",
        force3D: true,
      }
    )

    const items = pop.querySelectorAll(".cinema-story-stagger")
    if (items.length) {
      gsap.fromTo(
        items,
        { opacity: 0, y: 10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.36,
          stagger: 0.055,
          delay: 0.06,
          ease: "power3.out",
          force3D: true,
        }
      )
    }
  }, [])

  const toggleStory = useCallback(() => {
    if (isStoryOpenRef.current) {
      closeStory()
    } else {
      openStory()
    }
  }, [closeStory, openStory])

  // Clic extérieur + touche Échap pour fermer le panneau descriptif
  useEffect(() => {
    if (!isStoryOpen) return
    const handleOutside = (e: MouseEvent | TouchEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent) {
        if (e.key === "Escape") closeStory()
        return
      }
      if (storyWrapRef.current && !storyWrapRef.current.contains(e.target as Node)) {
        closeStory()
      }
    }
    document.addEventListener("mousedown", handleOutside)
    document.addEventListener("touchstart", handleOutside)
    document.addEventListener("keydown", handleOutside)
    return () => {
      document.removeEventListener("mousedown", handleOutside)
      document.removeEventListener("touchstart", handleOutside)
      document.removeEventListener("keydown", handleOutside)
    }
  }, [isStoryOpen, closeStory])

  // Démarrage / relance de la barre de progression auto-play GSAP
  const startAutoplayProgress = useCallback((triggerAdvance: () => void) => {
    const fill = progressFillRef.current
    autoplayTweenRef.current?.kill()
    if (!fill) return

    gsap.set(fill, { scaleX: 0 })
    const tween = gsap.to(fill, {
      scaleX: 1,
      duration: AUTOPLAY_DURATION,
      ease: "none",
      force3D: true,
      onComplete: () => {
        if (!isTransitioningRef.current && !isStoryOpenRef.current) {
          triggerAdvance()
        }
      },
    })
    if (isHoveredRef.current || isStoryOpenRef.current) {
      tween.pause()
    }
    autoplayTweenRef.current = tween
  }, [])

  // Révélation progressive GSAP des éléments de la slide active (détourage 3D + mot-clé SplitText + HUD un à un)
  const playSlideElementsReveal = useCallback((isInitialReload: boolean) => {
    const stage = stageRef.current
    const giantWord = giantWordRef.current
    const fgLayer = fgLayerRef.current
    if (!stage || !giantWord) return

    revealTlRef.current?.kill()
    splitInstanceRef.current?.revert()
    splitInstanceRef.current = null

    const split = new SplitText(giantWord, {
      type: "chars",
      charsClass: "cinema-char",
    })
    splitInstanceRef.current = split

    const topItems = stage.querySelectorAll(".cinema-reveal-top")
    const metricItems = stage.querySelectorAll(".cinema-reveal-metric")
    const leftActionItems = stage.querySelectorAll(".cinema-reveal-left")
    const rightControls = stage.querySelectorAll(".cinema-reveal-right")
    const previewCards = stage.querySelectorAll(
      '.cinema-slide-item[data-slot="2"], .cinema-slide-item[data-slot="3"]'
    )

    const tl = gsap.timeline({ defaults: { force3D: true } })
    revealTlRef.current = tl

    // Le détourage avant-plan se synchronise instantanément (0 saut visuel, pixels 100% identiques)
    if (fgLayer) {
      tl.to(
        fgLayer,
        {
          opacity: 1,
          duration: isInitialReload ? 0.5 : 0.24,
          ease: "power2.out",
        },
        0
      )
    }

    if (isInitialReload && previewCards.length) {
      tl.fromTo(
        previewCards,
        { opacity: 0, x: 46 },
        {
          opacity: 1,
          x: 0,
          duration: 0.9,
          stagger: 0.1,
          ease: "coutureSilk",
          clearProps: "x,opacity",
        },
        0.35
      )
    }

    // 1. Mot-clé monumental derrière le modèle (caractère par caractère depuis le centre)
    tl.fromTo(
      split.chars,
      {
        yPercent: 112,
        opacity: 0,
        rotateX: -26,
        scale: 0.92,
      },
      {
        yPercent: 0,
        opacity: 1,
        rotateX: 0,
        scale: 1,
        duration: isInitialReload ? 1.08 : 0.88,
        stagger: { each: 0.04, from: "center" },
        ease: "coutureSilk",
      },
      isInitialReload ? 0.14 : 0.04
    )

    // 2. Étiquettes supérieures
    if (topItems.length) {
      tl.fromTo(
        topItems,
        { opacity: 0, y: -12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.62,
          stagger: 0.07,
          ease: "power3.out",
        },
        isInitialReload ? 0.32 : 0.16
      )
    }

    // 3. Métriques couture une à une
    if (metricItems.length) {
      tl.fromTo(
        metricItems,
        { opacity: 0, y: 16 },
        {
          opacity: 1,
          y: 0,
          duration: 0.64,
          stagger: 0.065,
          ease: "power3.out",
        },
        isInitialReload ? 0.44 : 0.26
      )
    }

    // 4. Bouton gauche "En savoir plus" & devise
    if (leftActionItems.length) {
      tl.fromTo(
        leftActionItems,
        { opacity: 0, y: 16 },
        {
          opacity: 1,
          y: 0,
          duration: 0.64,
          stagger: 0.075,
          ease: "power3.out",
        },
        isInitialReload ? 0.56 : 0.36
      )
    }

    // 5. Contrôles de navigation + Gros CTA à droite
    if (rightControls.length) {
      tl.fromTo(
        rightControls,
        { opacity: 0, y: 16, scale: 0.96 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.68,
          stagger: 0.07,
          ease: "coutureSilk",
        },
        isInitialReload ? 0.64 : 0.44
      )
    }
  }, [])

  // Transition fluide bidirectionnelle (NEXT = agrandissement depuis la carte droite -> plein écran, PREV = rétrécissement du plein écran -> carte droite)
  const stepSlide = useCallback(
    (dir: "next" | "prev") => {
      if (isTransitioningRef.current) return
      const stage = stageRef.current
      const cur = activeIndexRef.current
      const targetIdx = dir === "next" ? (cur + 1) % total : (cur - 1 + total) % total

      isTransitioningRef.current = true
      setIsTransitioning(true)
      autoplayTweenRef.current?.kill()
      revealTlRef.current?.kill()
      if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current)
      if (revealDelayTimerRef.current) window.clearTimeout(revealDelayTimerRef.current)

      if (isStoryOpenRef.current) {
        closeStory()
      }

      // Sortie douce du mot-clé, du détourage avant-plan et du HUD avant l'expansion / rétrécissement
      const outgoingChars = splitInstanceRef.current?.chars || []
      if (outgoingChars.length) {
        gsap.to(outgoingChars, {
          yPercent: dir === "next" ? -64 : 64,
          opacity: 0,
          duration: 0.28,
          stagger: { each: 0.014, from: "center" },
          ease: "power2.in",
          force3D: true,
        })
      }

      if (fgLayerRef.current) {
        gsap.to(fgLayerRef.current, {
          opacity: 0,
          duration: 0.16,
          ease: "power1.in",
          force3D: true,
        })
      }

      if (stage) {
        const hudNodes = stage.querySelectorAll(
          ".cinema-reveal-top, .cinema-reveal-metric, .cinema-reveal-left, .cinema-reveal-right"
        )
        if (hudNodes.length) {
          gsap.to(hudNodes, {
            opacity: 0,
            y: 10,
            duration: 0.22,
            ease: "power2.in",
            force3D: true,
          })
        }
      }

      // Identifier l'unique slide qui boucle hors champ (0 -> 4 sur next, 4 -> 0 sur prev) afin d'éviter tout traversé d'écran
      const wrapIdx =
        dir === "next"
          ? (cur - 1 + total) % total // ancien slot 0 -> nouveau slot 4
          : (cur + 3) % total // ancien slot 4 -> nouveau slot 0

      setDirection(dir)
      setWrappingIndices([wrapIdx])
      setIsWordHidden(true)
      onChangeIndex(targetIdx)

      // Réinitialiser les décalages parallax sur toutes les slides (pour que les cartes restent parfaitement alignées)
      portraitSyncRefs.current.forEach((node) => {
        if (node) gsap.set(node, { x: 0, y: 0, yPercent: 0, scale: 1 })
      })
      if (fgLayerRef.current) {
        gsap.set(fgLayerRef.current, { x: 0, y: 0, yPercent: 0, scale: 1 })
      }
      if (wordLayerRef.current) {
        gsap.set(wordLayerRef.current, { x: 0, y: 0 })
      }

      // Révélation progressive des nouveaux éléments dès que la carte a presque terminé son agrandissement / rétrécissement
      revealDelayTimerRef.current = window.setTimeout(() => {
        setIsWordHidden(false)
        requestAnimationFrame(() => {
          playSlideElementsReveal(false)
        })
      }, 610)

      transitionTimerRef.current = window.setTimeout(() => {
        setWrappingIndices([])
        isTransitioningRef.current = false
        setIsTransitioning(false)
        startAutoplayProgress(() => stepSlide("next"))
      }, TRANSITION_MS + 40)
    },
    [total, closeStory, onChangeIndex, playSlideElementsReveal, startAutoplayProgress]
  )

  // Clic direct sur une carte aperçu (Carte 1 -> step next immédiat ; Carte 2 -> 2 pas fluides)
  const handlePreviewCardClick = useCallback(
    (slot: number) => {
      if (isTransitioningRef.current) return
      if (slot === 2) {
        stepSlide("next")
      } else if (slot === 3) {
        stepSlide("next")
      }
    },
    [stepSlide]
  )

  // Initialisation au premier chargement de la page (reload)
  useLayoutEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      playSlideElementsReveal(true)
      startAutoplayProgress(() => stepSlide("next"))
    }
  }, [playSlideElementsReveal, startAutoplayProgress, stepSlide])

  // Pause/reprise de l'autoplay quand le panneau "En savoir plus" est ouvert
  useEffect(() => {
    if (!autoplayTweenRef.current) return
    if (isStoryOpen || isHoveredRef.current) {
      autoplayTweenRef.current.pause()
    } else if (!isTransitioningRef.current) {
      autoplayTweenRef.current.resume()
    }
  }, [isStoryOpen])

  // GSAP ScrollTrigger : Parallaxe 3D synchronisée sur toutes les slides (Portrait actif + Détourage verrouillés, mot-clé en profondeur)
  useEffect(() => {
    const stage = stageRef.current
    const wordLayer = wordLayerRef.current
    const fgLayer = fgLayerRef.current
    const hud = hudRef.current
    if (!stage || !wordLayer || !fgLayer || !hud) return

    const proxy = { p: 0 }
    const ctx = gsap.context(() => {
      const scrollTl = gsap.timeline({
        scrollTrigger: {
          trigger: stage,
          start: "top top",
          end: "bottom top",
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      })

      scrollTl
        .to(
          proxy,
          {
            p: 1,
            ease: "none",
            onUpdate: () => {
              const p = proxy.p
              scrollProgressRef.current = p
              const activeNode = portraitSyncRefs.current[activeIndexRef.current]
              const yP = p * 4.5
              const sc = 1 + p * 0.03
              gsap.set(fgLayer, { yPercent: yP, scale: sc, force3D: true })
              if (activeNode) {
                gsap.set(activeNode, { yPercent: yP, scale: sc, force3D: true })
              }
            },
          },
          0
        )
        .to(
          wordLayer,
          { yPercent: 34, scale: 0.9, opacity: 0.04, ease: "none", force3D: true },
          0
        )
        .to(hud, { y: 26, opacity: 0.04, ease: "none", force3D: true }, 0)
    }, stage)

    return () => {
      ctx.revert()
      autoplayTweenRef.current?.kill()
      revealTlRef.current?.kill()
      splitInstanceRef.current?.revert()
      if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current)
      if (revealDelayTimerRef.current) window.clearTimeout(revealDelayTimerRef.current)
    }
  }, [])

  // Micro-parallaxe 3D ultra-sobre au mouvement de la souris (desktop, gsap.quickTo 60fps)
  useEffect(() => {
    const stage = stageRef.current
    const wordLayer = wordLayerRef.current
    const fgLayer = fgLayerRef.current
    if (!stage || !wordLayer || !fgLayer) return
    if (window.matchMedia("(pointer: coarse)").matches) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    const fgX = gsap.quickTo(fgLayer, "x", { duration: 0.85, ease: "power3.out" })
    const fgY = gsap.quickTo(fgLayer, "y", { duration: 0.85, ease: "power3.out" })
    const wordX = gsap.quickTo(wordLayer, "x", { duration: 1.0, ease: "power3.out" })
    const wordY = gsap.quickTo(wordLayer, "y", { duration: 1.0, ease: "power3.out" })

    const onMove = (e: PointerEvent) => {
      if (isTransitioningRef.current) return
      const rect = stage.getBoundingClientRect()
      const nx = (e.clientX - rect.left) / rect.width - 0.5
      const ny = (e.clientY - rect.top) / rect.height - 0.5

      const activeSync = portraitSyncRefs.current[activeIndexRef.current]
      const tx = nx * -10
      const ty = ny * -7

      fgX(tx)
      fgY(ty)
      if (activeSync) {
        gsap.to(activeSync, {
          x: tx,
          y: ty,
          duration: 0.85,
          ease: "power3.out",
          overwrite: "auto",
          force3D: true,
        })
      }
      wordX(nx * 20)
      wordY(ny * 12)
    }

    const onLeave = () => {
      fgX(0)
      fgY(0)
      const activeSync = portraitSyncRefs.current[activeIndexRef.current]
      if (activeSync) {
        gsap.to(activeSync, {
          x: 0,
          y: 0,
          duration: 0.85,
          ease: "power3.out",
          overwrite: "auto",
          force3D: true,
        })
      }
      wordX(0)
      wordY(0)
    }

    stage.addEventListener("pointermove", onMove, { passive: true })
    stage.addEventListener("pointerleave", onLeave, { passive: true })
    return () => {
      stage.removeEventListener("pointermove", onMove)
      stage.removeEventListener("pointerleave", onLeave)
    }
  }, [])

  const handleMouseEnterStage = () => {
    isHoveredRef.current = true
    autoplayTweenRef.current?.pause()
  }

  const handleMouseLeaveStage = () => {
    isHoveredRef.current = false
    if (!isTransitioningRef.current && !isStoryOpenRef.current) {
      autoplayTweenRef.current?.resume()
    }
  }

  const formattedCurrent = String(activeIndex + 1).padStart(2, "0")
  const formattedTotal = String(total).padStart(2, "0")

  return (
    <section
      ref={sectionRef}
      id="hero-accueil"
      className="cinema-hero-section"
      aria-label="Maison Incandescence — Présentation Haute Couture"
      style={
        {
          "--hero-accent-light": activeSlide.accentLight,
          "--hero-accent-glow": activeSlide.accentGlow,
          "--hero-contrast-text": activeSlide.contrastText,
        } as React.CSSProperties
      }
    >
      <div
        ref={stageRef}
        className={`cinema-hero-stage dir-${direction} ${isTransitioning ? "is-transitioning" : ""}`}
        onMouseEnter={handleMouseEnterStage}
        onMouseLeave={handleMouseLeaveStage}
      >
        {/* CARROUSEL EXPANSIBLE BIDIRECTIONNEL (NEXT = AGRANDISSEMENT, PREV = RÉTRÉCISSEMENT) — PHOTOS ORIGINALES HD */}
        <ul className="cinema-slider" aria-label="Créations Haute Couture">
          {slides.map((slide, idx) => {
            const slot = (idx - activeIndex + 1 + total) % total
            const isWrapping = wrappingIndices.includes(idx)
            const isPreviewCard = slot === 2 || slot === 3

            return (
              <li
                key={slide.name}
                data-slot={slot}
                className={`cinema-slide-item ${isWrapping ? "is-wrapping" : ""} ${
                  isPreviewCard ? "is-card" : ""
                }`}
                onClick={isPreviewCard ? () => handlePreviewCardClick(slot) : undefined}
                role={isPreviewCard ? "button" : undefined}
                tabIndex={isPreviewCard ? 0 : undefined}
                aria-label={
                  isPreviewCard ? `Afficher la création : ${slide.name}` : undefined
                }
                onKeyDown={
                  isPreviewCard
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          handlePreviewCardClick(slot)
                        }
                      }
                    : undefined
                }
              >
                {/* Fond ambiant plein cadre assorti à la tenue (révélé en douceur sur les côtés widescreen) */}
                <img
                  src={slide.image}
                  alt=""
                  aria-hidden="true"
                  className="cinema-slide-backdrop"
                  loading="eager"
                  decoding="async"
                />

                {/* Photographie ORIGINALE NON MODIFIÉE en clarté native 100% HD */}
                <div
                  ref={(el) => {
                    portraitSyncRefs.current[idx] = el
                  }}
                  className="cinema-parallax-sync"
                >
                  <img
                    src={slide.image}
                    alt={slide.name}
                    className="cinema-slide-portrait"
                    loading="eager"
                    decoding="async"
                  />
                </div>

                {/* Légende discrète visible uniquement lorsque la slide est en format carte aperçu */}
                <div className="cinema-card-caption" aria-hidden="true">
                  <span className="cinema-card-num">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className="cinema-card-keyword">{slide.keyword}</span>
                </div>
              </li>
            )
          })}
        </ul>

        {/* Voile atmosphérique sobre pour lisibilité du header transparent & du HUD */}
        <div className="cinema-hero-atmosphere" aria-hidden="true" />

        {/* Plan 2 : Mot-clé monumental unique camouflé derrière la silhouette (GSAP SplitText) */}
        <div
          ref={wordLayerRef}
          className={`cinema-hero-word-layer ${isWordHidden ? "is-hidden" : ""}`}
          aria-hidden="true"
        >
          <h1
            ref={giantWordRef}
            key={activeSlide.keyword}
            className="cinema-hero-giant-word"
            style={{
              color: activeSlide.wordColor,
              textShadow: activeSlide.wordShadow,
            }}
          >
            {activeSlide.keyword}
          </h1>
        </div>

        {/* Plan 3 : Détourage alpha HD issu de la photo originale exacte — occlusion 3D devant le mot-clé */}
        <div ref={fgLayerRef} className="cinema-hero-fg-layer" aria-hidden="true">
          <img
            src={activeSlide.cutoutImage}
            alt=""
            className="cinema-hero-fg-img"
            loading="eager"
            decoding="async"
          />
        </div>

        {/* Vignette inférieure douce pour contraste net des contrôles */}
        <div className="cinema-hero-bottom-vignette" aria-hidden="true" />

        {/* OVERLAY HUD ÉDITORIAL */}
        <div ref={hudRef} className="cinema-hero-hud">
          {/* Barre supérieure sobre sous le header transparent */}
          <div className="cinema-hero-top-bar">
            <span className="cinema-hero-atelier-pill cinema-reveal-top">
              <span className="cinema-pill-dot" />
              Atelier de Couture · Yaoundé
            </span>

            <span className="cinema-hero-slide-tag cinema-reveal-top">
              <span className="cinema-slide-tag-num">{formattedCurrent}</span>
              <span>{activeSlide.name}</span>
            </span>
          </div>

          {/* Barre inférieure : Gauche (Métriques + En savoir plus) | Droite (Navigation Prev/Next + Gros CTA) */}
          <div className="cinema-hero-bottom-bar">
            {/* GAUCHE : Métriques + Bouton "En savoir plus" */}
            <div ref={storyWrapRef} className="cinema-hero-left-col">
              {/* Panneau descriptif de l'image révélé au clic sur "En savoir plus" */}
              <div
                ref={storyPopoverRef}
                className="cinema-story-popover"
                style={{ display: "none", opacity: 0 }}
                role="dialog"
                aria-label={`Histoire de ${activeSlide.name}`}
              >
                <div className="cinema-story-head cinema-story-stagger">
                  <div className="cinema-story-title-group">
                    <span className="cinema-story-kicker">
                      {formattedCurrent} · {activeSlide.paletteLabel}
                    </span>
                    <h2 className="cinema-story-name">{activeSlide.name}</h2>
                  </div>
                  <button
                    type="button"
                    className="cinema-story-close"
                    onClick={closeStory}
                    aria-label="Fermer la description"
                  >
                    <X size={15} />
                  </button>
                </div>
                <p className="cinema-story-text cinema-story-stagger">
                  {activeSlide.desc}
                </p>
              </div>

              {/* Métriques Couture minimalistes */}
              <div className="cinema-hero-metrics" aria-label="Repères de la Maison">
                <div className="cinema-metric-item cinema-reveal-metric">
                  <span className="cinema-metric-val">28 pts</span>
                  <span className="cinema-metric-label">Patronage sur-mesure</span>
                </div>
                <div className="cinema-metric-item cinema-reveal-metric">
                  <span className="cinema-metric-val">100%</span>
                  <span className="cinema-metric-label">Façon main atelier</span>
                </div>
                <div className="cinema-metric-item cinema-reveal-metric">
                  <span className="cinema-metric-val">32+</span>
                  <span className="cinema-metric-label">Silhouettes couture</span>
                </div>
              </div>

              {/* Bouton gauche "En savoir plus" + devise discrète */}
              <div className="cinema-hero-left-actions">
                <button
                  type="button"
                  className={`cinema-learn-more-btn cinema-reveal-left ${isStoryOpen ? "is-open" : ""}`}
                  onClick={toggleStory}
                  aria-expanded={isStoryOpen}
                >
                  <span>{isStoryOpen ? "Refermer" : "En savoir plus"}</span>
                  <span className="cinema-learn-icon" aria-hidden="true">
                    <Plus size={14} strokeWidth={2.2} />
                  </span>
                </button>

                <p className="cinema-hero-motto cinema-reveal-left">
                  Les principes de la haute couture au service de toutes les familles.
                </p>
              </div>
            </div>

            {/* DROITE : Navigation fluide Prev/Next + Progression + Gros Bouton CTA */}
            <div className="cinema-hero-right-col">
              <div className="cinema-nav-pill cinema-reveal-right">
                <button
                  type="button"
                  className="cinema-nav-arrow"
                  onClick={() => stepSlide("prev")}
                  aria-label="Création précédente"
                >
                  <ChevronLeft size={16} />
                </button>

                <span className="cinema-nav-counter">
                  {formattedCurrent}/{formattedTotal}
                </span>

                <span className="cinema-nav-progress-track" aria-hidden="true">
                  <span ref={progressFillRef} className="cinema-nav-progress-fill" />
                </span>

                <button
                  type="button"
                  className="cinema-nav-arrow"
                  onClick={() => stepSlide("next")}
                  aria-label="Création suivante"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <button
                type="button"
                className="cinema-cta-group cinema-reveal-right"
                onClick={onPrimaryCta}
              >
                <span className="cinema-cta-pill">Découvrir la Collection</span>
                <span className="cinema-cta-circle" aria-hidden="true">
                  <ArrowUpRight size={20} strokeWidth={2} />
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
