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
  heroImage: string
  ambientImage: string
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
const TRANSITION_MS = 740
const CURSOR_IDLE_RESUME_MS = 450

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

  // Synchronisation parallax entre la photo active (slot 0) et son détourage avant-plan
  const portraitSyncRefs = useRef<(HTMLDivElement | null)[]>([])

  const [direction, setDirection] = useState<SlideDirection>("init")
  const [cushionIndex, setCushionIndex] = useState<number>(activeIndex)
  const [wrappingIndices, setWrappingIndices] = useState<number[]>([])
  const [isStoryOpen, setIsStoryOpen] = useState<boolean>(false)
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false)
  const [isWordHidden, setIsWordHidden] = useState<boolean>(false)

  const isTransitioningRef = useRef<boolean>(false)
  const isCursorMovingRef = useRef<boolean>(false)
  const isStoryOpenRef = useRef<boolean>(false)
  const activeIndexRef = useRef<number>(activeIndex)
  const splitInstanceRef = useRef<SplitText | null>(null)
  const autoplayTweenRef = useRef<gsap.core.Tween | null>(null)
  const revealTlRef = useRef<gsap.core.Timeline | null>(null)
  const transitionTimerRef = useRef<number | null>(null)
  const revealDelayTimerRef = useRef<number | null>(null)
  const cursorIdleTimerRef = useRef<number | null>(null)

  activeIndexRef.current = activeIndex
  isStoryOpenRef.current = isStoryOpen

  // Préchargement léger des 5 photos optimisées HD + fonds pré-floutés + détourages alpha
  useEffect(() => {
    slides.forEach((slide) => {
      ;[slide.heroImage, slide.ambientImage, slide.cutoutImage].forEach((src) => {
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
      duration: 0.26,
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
        duration: 0.42,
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
          duration: 0.34,
          stagger: 0.05,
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
    if (isStoryOpenRef.current || isCursorMovingRef.current) {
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

    const tl = gsap.timeline({ defaults: { force3D: true } })
    revealTlRef.current = tl

    // Le détourage avant-plan se synchronise sans saut visuel
    if (fgLayer) {
      tl.to(
        fgLayer,
        {
          opacity: 1,
          duration: isInitialReload ? 0.45 : 0.22,
          ease: "power2.out",
        },
        0
      )
    }

    // 1. Mot-clé monumental derrière le modèle (caractère par caractère depuis le centre)
    tl.fromTo(
      split.chars,
      {
        yPercent: 110,
        opacity: 0,
        rotateX: -24,
        scale: 0.93,
      },
      {
        yPercent: 0,
        opacity: 1,
        rotateX: 0,
        scale: 1,
        duration: isInitialReload ? 1.02 : 0.84,
        stagger: { each: 0.038, from: "center" },
        ease: "coutureSilk",
      },
      isInitialReload ? 0.12 : 0.04
    )

    // 2. Étiquettes supérieures
    if (topItems.length) {
      tl.fromTo(
        topItems,
        { opacity: 0, y: -12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.58,
          stagger: 0.06,
          ease: "power3.out",
        },
        isInitialReload ? 0.28 : 0.14
      )
    }

    // 3. Métriques couture une à une
    if (metricItems.length) {
      tl.fromTo(
        metricItems,
        { opacity: 0, y: 15 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          stagger: 0.06,
          ease: "power3.out",
        },
        isInitialReload ? 0.4 : 0.22
      )
    }

    // 4. Bouton gauche "En savoir plus" & devise
    if (leftActionItems.length) {
      tl.fromTo(
        leftActionItems,
        { opacity: 0, y: 15 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          stagger: 0.07,
          ease: "power3.out",
        },
        isInitialReload ? 0.5 : 0.32
      )
    }

    // 5. Contrôles de navigation + Gros CTA à droite
    if (rightControls.length) {
      tl.fromTo(
        rightControls,
        { opacity: 0, y: 15, scale: 0.96 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.62,
          stagger: 0.065,
          ease: "coutureSilk",
        },
        isInitialReload ? 0.58 : 0.4
      )
    }
  }, [])

  // Transition fluide bidirectionnelle :
  // - NEXT : Carte 1 s'agrandit en plein écran, Cartes 2/3/4 se poussent dynamiquement vers la gauche
  // - PREV : L'image plein écran rétrécit en Carte 1, Cartes 1/2/3 se poussent dynamiquement vers la droite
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

      // Sortie douce du mot-clé, du détourage avant-plan et du HUD
      const outgoingChars = splitInstanceRef.current?.chars || []
      if (outgoingChars.length) {
        gsap.to(outgoingChars, {
          yPercent: dir === "next" ? -60 : 60,
          opacity: 0,
          duration: 0.24,
          stagger: { each: 0.012, from: "center" },
          ease: "power2.in",
          force3D: true,
        })
      }

      if (fgLayerRef.current) {
        gsap.to(fgLayerRef.current, {
          opacity: 0,
          duration: 0.14,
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
            y: 8,
            duration: 0.2,
            ease: "power2.in",
            force3D: true,
          })
        }
      }

      // Coussin arrière fixe :
      // - Sur NEXT : garde l'ancienne slide active (cur) en plein écran sous la carte qui s'agrandit
      // - Sur PREV : place immédiatement la nouvelle slide (targetIdx) en plein écran sous l'image qui rétrécit
      setCushionIndex(dir === "next" ? cur : targetIdx)

      // Unique slide qui boucle entre le plein écran (slot 0) et la 4e carte masquée (slot 4) sans traverser l'écran
      const wrapIdx = dir === "next" ? cur : targetIdx

      setDirection(dir)
      setWrappingIndices([wrapIdx])
      setIsWordHidden(true)
      onChangeIndex(targetIdx)

      // Réinitialiser les décalages parallax sur toutes les slides
      portraitSyncRefs.current.forEach((node) => {
        if (node) gsap.set(node, { x: 0, y: 0, yPercent: 0, scale: 1 })
      })
      if (fgLayerRef.current) {
        gsap.set(fgLayerRef.current, { x: 0, y: 0, yPercent: 0, scale: 1 })
      }
      if (wordLayerRef.current) {
        gsap.set(wordLayerRef.current, { x: 0, y: 0 })
      }

      // Révélation progressive des nouveaux éléments dès l'arrivée de l'image
      revealDelayTimerRef.current = window.setTimeout(() => {
        setIsWordHidden(false)
        requestAnimationFrame(() => {
          playSlideElementsReveal(false)
        })
      }, 540)

      transitionTimerRef.current = window.setTimeout(() => {
        setWrappingIndices([])
        setCushionIndex(targetIdx)
        isTransitioningRef.current = false
        setIsTransitioning(false)
        startAutoplayProgress(() => stepSlide("next"))
      }, TRANSITION_MS + 35)
    },
    [total, closeStory, onChangeIndex, playSlideElementsReveal, startAutoplayProgress]
  )

  // Clic direct sur l'une des 3 cartes visibles à droite
  const handlePreviewCardClick = useCallback(
    (slot: number) => {
      if (isTransitioningRef.current) return
      if (slot >= 1 && slot <= 3) {
        stepSlide("next")
      }
    },
    [stepSlide]
  )

  // Initialisation StrictMode-safe au chargement / reload
  useLayoutEffect(() => {
    playSlideElementsReveal(true)
    startAutoplayProgress(() => stepSlide("next"))

    return () => {
      revealTlRef.current?.kill()
      autoplayTweenRef.current?.kill()
      splitInstanceRef.current?.revert()
      splitInstanceRef.current = null
      if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current)
      if (revealDelayTimerRef.current) window.clearTimeout(revealDelayTimerRef.current)
      if (cursorIdleTimerRef.current) window.clearTimeout(cursorIdleTimerRef.current)
    }
  }, [playSlideElementsReveal, startAutoplayProgress, stepSlide])

  // Pause/reprise de l'autoplay quand le panneau "En savoir plus" est ouvert/fermé
  useEffect(() => {
    if (!autoplayTweenRef.current) return
    if (isStoryOpen) {
      autoplayTweenRef.current.pause()
    } else if (!isTransitioningRef.current && !isCursorMovingRef.current) {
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
    }
  }, [])

  // Pause fluide de la barre UNIQUEMENT pendant que le curseur bouge -> reprise automatique dès l'arrêt du curseur
  // + Micro-parallaxe 3D sobre au curseur (desktop)
  useEffect(() => {
    const stage = stageRef.current
    const wordLayer = wordLayerRef.current
    const fgLayer = fgLayerRef.current
    if (!stage || !wordLayer || !fgLayer) return

    const isCoarse = window.matchMedia("(pointer: coarse)").matches
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    const fgX = !isCoarse && !reducedMotion ? gsap.quickTo(fgLayer, "x", { duration: 0.75, ease: "power3.out" }) : null
    const fgY = !isCoarse && !reducedMotion ? gsap.quickTo(fgLayer, "y", { duration: 0.75, ease: "power3.out" }) : null
    const wordX = !isCoarse && !reducedMotion ? gsap.quickTo(wordLayer, "x", { duration: 0.9, ease: "power3.out" }) : null
    const wordY = !isCoarse && !reducedMotion ? gsap.quickTo(wordLayer, "y", { duration: 0.9, ease: "power3.out" }) : null

    const resumeAfterIdle = () => {
      isCursorMovingRef.current = false
      if (!isTransitioningRef.current && !isStoryOpenRef.current) {
        autoplayTweenRef.current?.resume()
      }
    }

    const onMove = (e: PointerEvent) => {
      // 1. Pause temporaire pendant le mouvement du curseur, puis reprise automatique dès qu'il s'arrête
      if (e.pointerType === "mouse") {
        if (!isCursorMovingRef.current) {
          isCursorMovingRef.current = true
          autoplayTweenRef.current?.pause()
        }
        if (cursorIdleTimerRef.current) {
          window.clearTimeout(cursorIdleTimerRef.current)
        }
        cursorIdleTimerRef.current = window.setTimeout(resumeAfterIdle, CURSOR_IDLE_RESUME_MS)
      }

      // 2. Micro-parallaxe 3D fluide sur desktop
      if (isTransitioningRef.current || !fgX || !fgY || !wordX || !wordY) return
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
          duration: 0.75,
          ease: "power3.out",
          overwrite: "auto",
          force3D: true,
        })
      }
      wordX(nx * 18)
      wordY(ny * 11)
    }

    const onLeave = () => {
      if (cursorIdleTimerRef.current) {
        window.clearTimeout(cursorIdleTimerRef.current)
        cursorIdleTimerRef.current = null
      }
      resumeAfterIdle()

      if (fgX && fgY && wordX && wordY) {
        fgX(0)
        fgY(0)
        const activeSync = portraitSyncRefs.current[activeIndexRef.current]
        if (activeSync) {
          gsap.to(activeSync, {
            x: 0,
            y: 0,
            duration: 0.75,
            ease: "power3.out",
            overwrite: "auto",
            force3D: true,
          })
        }
        wordX(0)
        wordY(0)
      }
    }

    stage.addEventListener("pointermove", onMove, { passive: true })
    stage.addEventListener("pointerleave", onLeave, { passive: true })
    return () => {
      stage.removeEventListener("pointermove", onMove)
      stage.removeEventListener("pointerleave", onLeave)
      if (cursorIdleTimerRef.current) {
        window.clearTimeout(cursorIdleTimerRef.current)
      }
    }
  }, [])

  const cushionSlide = slides[cushionIndex] || activeSlide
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
      >
        {/* COUSSIN ARRIÈRE PLEIN ÉCRAN (permet d'afficher les 4 cartes restantes à droite : 3 visibles + 1 masquée) */}
        <div className="cinema-bg-cushion" aria-hidden="true">
          <img
            src={cushionSlide.ambientImage}
            alt=""
            className="cinema-slide-backdrop"
            loading="eager"
            decoding="async"
          />
          <img
            src={cushionSlide.heroImage}
            alt=""
            className="cinema-slide-portrait is-feathered"
            loading="eager"
            decoding="async"
          />
        </div>

        {/* CARROUSEL EXPANSIBLE BIDIRECTIONNEL (Slot 0 = Plein écran | Slots 1,2,3 = 3 cartes visibles | Slot 4 = 4e carte masquée) */}
        <ul className="cinema-slider" aria-label="Créations Haute Couture">
          {slides.map((slide, idx) => {
            const slot = (idx - activeIndex + total) % total
            const isWrapping = wrappingIndices.includes(idx)
            const isPreviewCard = slot >= 1 && slot <= 3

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
                {/* Fond ambiant pré-flouté ultra-léger (0.4 Ko, 0 calcul blur GPU temps réel !) */}
                <img
                  src={slide.ambientImage}
                  alt=""
                  aria-hidden="true"
                  className="cinema-slide-backdrop"
                  loading="eager"
                  decoding="async"
                />

                {/* Photographie ORIGINALE HD allégée (netteté native préservée, 60fps fluides) */}
                <div
                  ref={(el) => {
                    portraitSyncRefs.current[idx] = el
                  }}
                  className="cinema-parallax-sync"
                >
                  <img
                    src={slide.heroImage}
                    alt={slide.name}
                    className="cinema-slide-portrait"
                    loading="eager"
                    decoding="async"
                  />
                </div>

                {/* Légende discrète visible uniquement sur les cartes aperçu */}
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

        {/* Plan 3 : Détourage alpha HD léger aligné au pixel — occlusion 3D devant le mot-clé */}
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
