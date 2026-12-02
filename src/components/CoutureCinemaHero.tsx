import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { SplitText } from "gsap/SplitText"
import { CustomEase } from "gsap/CustomEase"
import { Flip } from "gsap/Flip"
import { ArrowUpRight, ChevronLeft, ChevronRight, Plus, X } from "lucide-react"
import "./CoutureCinemaHero.css"

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase, Flip)

// Courbes haute couture personnalisées via GSAP CustomEase
CustomEase.create("coutureSilk", "0.22, 1, 0.36, 1")
CustomEase.create("coutureExpand", "0.76, 0, 0.24, 1")

export interface CoutureHeroSlide {
  name: string
  keyword: string
  wideImage: string
  cutoutImage: string
  objectPosition: string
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

const AUTOPLAY_DURATION = 7.5

export default function CoutureCinemaHero({
  slides,
  activeIndex,
  onChangeIndex,
  onPrimaryCta,
}: CoutureCinemaHeroProps) {
  const total = slides.length
  const nextIndex = (activeIndex + 1) % total
  const prevIndex = (activeIndex - 1 + total) % total

  const activeSlide = slides[activeIndex]
  const nextSlide = slides[nextIndex]

  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const bgLayerRef = useRef<HTMLDivElement>(null)
  const wordLayerRef = useRef<HTMLDivElement>(null)
  const giantWordRef = useRef<HTMLHeadingElement>(null)
  const fgLayerRef = useRef<HTMLDivElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const nextThumbBtnRef = useRef<HTMLButtonElement>(null)
  const nextCardRef = useRef<HTMLDivElement>(null)
  const progressFillRef = useRef<HTMLSpanElement>(null)

  const flyerRef = useRef<HTMLDivElement>(null)
  const flyerImgRef = useRef<HTMLImageElement>(null)

  const storyWrapRef = useRef<HTMLDivElement>(null)
  const storyPopoverRef = useRef<HTMLDivElement>(null)

  const [flyerSlideIndex, setFlyerSlideIndex] = useState<number>(nextIndex)
  const [isStoryOpen, setIsStoryOpen] = useState<boolean>(false)
  const isTransitioningRef = useRef<boolean>(false)
  const isHoveredRef = useRef<boolean>(false)
  const isStoryOpenRef = useRef<boolean>(false)
  const hasMountedRef = useRef<boolean>(false)
  const splitInstanceRef = useRef<SplitText | null>(null)
  const autoplayTweenRef = useRef<gsap.core.Tween | null>(null)
  const revealTlRef = useRef<gsap.core.Timeline | null>(null)
  const activeIndexRef = useRef<number>(activeIndex)
  const pendingRevealRef = useRef<boolean>(false)

  activeIndexRef.current = activeIndex
  isStoryOpenRef.current = isStoryOpen

  // Préchargement complet des 5 plans 16:9 + 5 détourages alpha WebP pour 0 latence
  useEffect(() => {
    slides.forEach((slide) => {
      ;[slide.wideImage, slide.cutoutImage].forEach((src) => {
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

  // Animation progressive des éléments de la slide active (mot-clé SplitText + HUD un à un)
  const playSlideElementsReveal = useCallback((isInitialReload: boolean) => {
    const stage = stageRef.current
    const giantWord = giantWordRef.current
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
    const rightCta = stage.querySelector(".cinema-reveal-cta")
    const nextCard = nextCardRef.current

    const tl = gsap.timeline({
      defaults: { force3D: true },
    })
    revealTlRef.current = tl

    if (isInitialReload) {
      // Orchestration complète du reload initial de la hero-section
      if (bgLayerRef.current && fgLayerRef.current) {
        tl.fromTo(
          [bgLayerRef.current, fgLayerRef.current],
          { scale: 1.09, opacity: 0.2 },
          {
            scale: 1,
            opacity: 1,
            duration: 1.25,
            ease: "coutureSilk",
          },
          0
        )
      }
    }

    // 1. Apparition du mot-clé monumental derrière le modèle (caractère par caractère depuis le centre)
    tl.fromTo(
      split.chars,
      {
        yPercent: 118,
        opacity: 0,
        rotateX: -28,
        scale: 0.92,
      },
      {
        yPercent: 0,
        opacity: 1,
        rotateX: 0,
        scale: 1,
        duration: isInitialReload ? 1.1 : 0.92,
        stagger: { each: 0.042, from: "center" },
        ease: "coutureSilk",
      },
      isInitialReload ? 0.16 : 0.04
    )

    // 2. Étiquettes supérieures discrètes
    if (topItems.length) {
      tl.fromTo(
        topItems,
        { opacity: 0, y: -14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.65,
          stagger: 0.07,
          ease: "power3.out",
        },
        isInitialReload ? 0.34 : 0.18
      )
    }

    // 3. Métriques couture une à une
    if (metricItems.length) {
      tl.fromTo(
        metricItems,
        { opacity: 0, y: 18 },
        {
          opacity: 1,
          y: 0,
          duration: 0.68,
          stagger: 0.07,
          ease: "power3.out",
        },
        isInitialReload ? 0.44 : 0.28
      )
    }

    // 4. Bouton gauche "En savoir plus" & devise
    if (leftActionItems.length) {
      tl.fromTo(
        leftActionItems,
        { opacity: 0, y: 18 },
        {
          opacity: 1,
          y: 0,
          duration: 0.68,
          stagger: 0.08,
          ease: "power3.out",
        },
        isInitialReload ? 0.56 : 0.38
      )
    }

    // 5. Gros bouton CTA à droite
    if (rightCta) {
      tl.fromTo(
        rightCta,
        { opacity: 0, y: 18, scale: 0.96 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.72,
          ease: "coutureSilk",
        },
        isInitialReload ? 0.64 : 0.46
      )
    }

    // 6. Nouvelle carte image suivante en bas à droite
    if (nextCard) {
      tl.fromTo(
        nextCard,
        { opacity: 0, y: 22, scale: 0.9 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.76,
          ease: "coutureSilk",
        },
        isInitialReload ? 0.72 : 0.54
      )
    }
  }, [])

  // Démarrage / relance de la barre de progression auto-play GSAP
  const startAutoplayProgress = useCallback(
    (triggerAdvance: () => void) => {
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
    },
    []
  )

  // Transition visible : la carte bas-droite se déplace et s'étend sur tout l'écran via GSAP Flip
  const transitionToSlide = useCallback(
    (targetIdx: number) => {
      if (isTransitioningRef.current || targetIdx === activeIndexRef.current) return
      const stage = stageRef.current
      const flyer = flyerRef.current
      const flyerImg = flyerImgRef.current
      const thumbBtn = nextThumbBtnRef.current

      if (!stage || !flyer || !flyerImg || !thumbBtn) {
        onChangeIndex(targetIdx)
        return
      }

      isTransitioningRef.current = true
      autoplayTweenRef.current?.kill()
      revealTlRef.current?.kill()

      if (isStoryOpenRef.current) {
        closeStory()
      }

      // Mesure exacte de la carte miniature en bas à droite relative à la scène
      const stageRect = stage.getBoundingClientRect()
      const thumbRect = thumbBtn.getBoundingClientRect()
      const startLeft = thumbRect.left - stageRect.left
      const startTop = thumbRect.top - stageRect.top
      const startW = thumbRect.width
      const startH = thumbRect.height

      setFlyerSlideIndex(targetIdx)
      flyerImg.src = slides[targetIdx].wideImage
      flyerImg.style.objectPosition = slides[targetIdx].objectPosition

      const outgoingChars = splitInstanceRef.current?.chars || []
      const hudNodes = stage.querySelectorAll(
        ".cinema-reveal-top, .cinema-reveal-metric, .cinema-reveal-left, .cinema-reveal-cta"
      )

      // 1. Sortie douce des éléments de l'image précédente en parallèle
      if (outgoingChars.length) {
        gsap.to(outgoingChars, {
          yPercent: -68,
          opacity: 0,
          duration: 0.34,
          stagger: { each: 0.016, from: "center" },
          ease: "power2.in",
          force3D: true,
        })
      }

      if (hudNodes.length) {
        gsap.to(hudNodes, {
          opacity: 0,
          y: 12,
          duration: 0.26,
          ease: "power2.in",
          force3D: true,
        })
      }

      if (nextCardRef.current) {
        gsap.to(nextCardRef.current, {
          opacity: 0,
          scale: 0.94,
          duration: 0.22,
          ease: "power2.in",
          force3D: true,
        })
      }

      // 2. Positionnement initial exact sur la carte bas-droite puis capture GSAP Flip (0 flash)
      flyer.classList.remove("is-expanded")
      gsap.set(flyer, {
        clearProps: "x,y,scale,scaleX,scaleY",
        left: startLeft,
        top: startTop,
        width: startW,
        height: startH,
        borderRadius: 14,
        opacity: 1,
        visibility: "visible",
      })
      gsap.set(flyerImg, { scale: 1.12, force3D: true })

      const flipState = Flip.getState(flyer, { props: "borderRadius" })

      // Passage en état plein écran exact (-3% / 106% identique au bgLayer)
      flyer.classList.add("is-expanded")

      // 3. Déplacement visible & expansion plein écran orchestrés immédiatement par GSAP Flip + CustomEase
      if (bgLayerRef.current && fgLayerRef.current) {
        gsap.to([bgLayerRef.current, fgLayerRef.current], {
          scale: 0.96,
          opacity: 0.5,
          duration: 0.84,
          ease: "power2.inOut",
          force3D: true,
        })
      }

      gsap.to(flyerImg, {
        scale: 1,
        duration: 0.96,
        ease: "coutureExpand",
        force3D: true,
      })

      Flip.from(flipState, {
        duration: 0.96,
        ease: "coutureExpand",
        scale: false,
        absolute: false,
        props: "borderRadius",
        onComplete: () => {
          pendingRevealRef.current = true
          onChangeIndex(targetIdx)
        },
      })
    },
    [slides, onChangeIndex, closeStory]
  )

  // Stabilisation après mise à jour de activeIndex : fondu instantané du flyer + révélation progressive un à un
  useLayoutEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      playSlideElementsReveal(true)
      startAutoplayProgress(() => transitionToSlide((activeIndexRef.current + 1) % total))
      return
    }

    if (pendingRevealRef.current) {
      pendingRevealRef.current = false
      const flyer = flyerRef.current

      if (bgLayerRef.current && fgLayerRef.current) {
        gsap.set([bgLayerRef.current, fgLayerRef.current], { scale: 1, opacity: 1, force3D: true })
      }

      if (flyer) {
        gsap.to(flyer, {
          opacity: 0,
          duration: 0.22,
          ease: "power1.out",
          onComplete: () => {
            flyer.classList.remove("is-expanded")
            gsap.set(flyer, { visibility: "hidden", opacity: 0 })
            isTransitioningRef.current = false
            startAutoplayProgress(() => transitionToSlide((activeIndexRef.current + 1) % total))
          },
        })
      } else {
        isTransitioningRef.current = false
        startAutoplayProgress(() => transitionToSlide((activeIndexRef.current + 1) % total))
      }

      playSlideElementsReveal(false)
    } else {
      // Changement externe éventuel
      playSlideElementsReveal(false)
      startAutoplayProgress(() => transitionToSlide((activeIndexRef.current + 1) % total))
    }
  }, [activeIndex, total, playSlideElementsReveal, startAutoplayProgress, transitionToSlide])

  // Pause/reprise propre de l'autoplay quand le panneau "En savoir plus" s'ouvre/ferme
  useEffect(() => {
    if (!autoplayTweenRef.current) return
    if (isStoryOpen || isHoveredRef.current) {
      autoplayTweenRef.current.pause()
    } else if (!isTransitioningRef.current) {
      autoplayTweenRef.current.resume()
    }
  }, [isStoryOpen])

  // GSAP ScrollTrigger : Parallaxe 3D 3 plans (Fond -> Mot monumental -> Sujet avant-plan) au scroll-up, scroll-down et sortie
  useEffect(() => {
    const stage = stageRef.current
    const bgLayer = bgLayerRef.current
    const wordLayer = wordLayerRef.current
    const fgLayer = fgLayerRef.current
    const hud = hudRef.current
    if (!stage || !bgLayer || !wordLayer || !fgLayer || !hud) return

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

      // Fond et sujet détouré restent 100% synchronisés (zéro contour fantôme),
      // tandis que le mot-clé monumental glisse en profondeur 3D derrière la silhouette
      // au scroll-down (sortie) comme au scroll-up (retour fluide)
      scrollTl
        .to(
          [bgLayer, fgLayer],
          { yPercent: 5, scale: 1.035, ease: "none", force3D: true },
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
    }
  }, [])

  // Micro-parallaxe 3D ultra-sobre au mouvement de la souris (desktop uniquement, gsap.quickTo 60fps)
  useEffect(() => {
    const stage = stageRef.current
    const bgLayer = bgLayerRef.current
    const wordLayer = wordLayerRef.current
    const fgLayer = fgLayerRef.current
    if (!stage || !bgLayer || !wordLayer || !fgLayer) return
    if (window.matchMedia("(pointer: coarse)").matches) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    const bgX = gsap.quickTo(bgLayer, "x", { duration: 0.85, ease: "power3.out" })
    const bgY = gsap.quickTo(bgLayer, "y", { duration: 0.85, ease: "power3.out" })
    const fgX = gsap.quickTo(fgLayer, "x", { duration: 0.85, ease: "power3.out" })
    const fgY = gsap.quickTo(fgLayer, "y", { duration: 0.85, ease: "power3.out" })
    const wordX = gsap.quickTo(wordLayer, "x", { duration: 1.0, ease: "power3.out" })
    const wordY = gsap.quickTo(wordLayer, "y", { duration: 1.0, ease: "power3.out" })

    const onMove = (e: PointerEvent) => {
      if (isTransitioningRef.current) return
      const rect = stage.getBoundingClientRect()
      const nx = (e.clientX - rect.left) / rect.width - 0.5
      const ny = (e.clientY - rect.top) / rect.height - 0.5

      // Fond et sujet avant-plan bougent en cohésion parfaite (zéro décalage de contour),
      // tandis que le mot-clé monumental glisse dans l'espace 3D intermédiaire
      bgX(nx * -12)
      bgY(ny * -8)
      fgX(nx * -12)
      fgY(ny * -8)
      wordX(nx * 20)
      wordY(ny * 12)
    }

    const onLeave = () => {
      bgX(0)
      bgY(0)
      fgX(0)
      fgY(0)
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
        className="cinema-hero-stage"
        onMouseEnter={handleMouseEnterStage}
        onMouseLeave={handleMouseLeaveStage}
      >
        {/* SCÈNE 3D 3 PLANS : FOND -> MOT-CLÉ MONUMENTAL -> SILHOUETTE DÉTOURÉE */}
        <div ref={sceneRef} className="cinema-hero-scene">
          {/* Plan 1 : Photographie 16:9 plein cadre */}
          <div ref={bgLayerRef} className="cinema-hero-bg-layer">
            <img
              src={activeSlide.wideImage}
              alt={activeSlide.name}
              className="cinema-hero-bg-img"
              style={{ objectPosition: activeSlide.objectPosition }}
              loading="eager"
              decoding="async"
            />
          </div>

          {/* Voile atmosphérique sobre */}
          <div className="cinema-hero-atmosphere" aria-hidden="true" />

          {/* Plan 2 : Mot-clé monumental unique camouflé derrière le modèle (SplitText GSAP) */}
          <div ref={wordLayerRef} className="cinema-hero-word-layer" aria-hidden="true">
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

          {/* Plan 3 : Détourage alpha exact du sujet au-dessus du mot-clé pour véritable profondeur 3D */}
          <div ref={fgLayerRef} className="cinema-hero-fg-layer" aria-hidden="true">
            <img
              src={activeSlide.cutoutImage}
              alt=""
              className="cinema-hero-fg-img"
              style={{ objectPosition: activeSlide.objectPosition }}
              loading="eager"
              decoding="async"
            />
          </div>

          {/* Vignette inférieure douce pour lisibilité parfaite du HUD */}
          <div className="cinema-hero-bottom-vignette" aria-hidden="true" />
        </div>

        {/* CALQUE DE TRANSITION VISIBLE : EXPANSION CARTE BAS-DROITE -> PLEIN ÉCRAN (GSAP FLIP) */}
        <div ref={flyerRef} className="cinema-hero-flyer" aria-hidden="true">
          <img
            ref={flyerImgRef}
            src={slides[flyerSlideIndex]?.wideImage || nextSlide.wideImage}
            alt=""
            className="cinema-hero-flyer-img"
            style={{
              objectPosition:
                slides[flyerSlideIndex]?.objectPosition || nextSlide.objectPosition,
            }}
          />
        </div>

        {/* OVERLAY HUD ÉDITORIAL */}
        <div ref={hudRef} className="cinema-hero-hud">
          {/* Barre supérieure sobre */}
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

          {/* Barre inférieure : Gauche (Métriques + En savoir plus) | Droite (Gros CTA + Image suivante) */}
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

            {/* DROITE : Gros Bouton CTA + Carte Image Suivante */}
            <div className="cinema-hero-right-col">
              <button
                type="button"
                className="cinema-cta-group cinema-reveal-cta"
                onClick={onPrimaryCta}
              >
                <span className="cinema-cta-pill">Découvrir la Collection</span>
                <span className="cinema-cta-circle" aria-hidden="true">
                  <ArrowUpRight size={20} strokeWidth={2} />
                </span>
              </button>

              {/* Carte miniature de l'image suivante en bas à droite */}
              <div ref={nextCardRef} className="cinema-next-card">
                <button
                  ref={nextThumbBtnRef}
                  type="button"
                  className="cinema-next-thumb-btn"
                  onClick={() => transitionToSlide(nextIndex)}
                  aria-label={`Afficher la création suivante : ${nextSlide.name}`}
                >
                  <img
                    src={nextSlide.wideImage}
                    alt={nextSlide.name}
                    className="cinema-next-thumb-img"
                    style={{ objectPosition: nextSlide.objectPosition }}
                    loading="eager"
                    decoding="async"
                  />
                  <span className="cinema-next-thumb-scrim" aria-hidden="true" />
                  <span className="cinema-next-thumb-caption">
                    <span className="cinema-next-eyebrow">Suivante</span>
                    <span className="cinema-next-keyword">{nextSlide.keyword}</span>
                  </span>
                </button>

                <div className="cinema-next-footer">
                  <span className="cinema-next-counter">
                    {formattedCurrent}/{formattedTotal}
                  </span>
                  <span className="cinema-next-progress-track" aria-hidden="true">
                    <span ref={progressFillRef} className="cinema-next-progress-fill" />
                  </span>
                  <div className="cinema-next-nav-btns">
                    <button
                      type="button"
                      className="cinema-mini-arrow"
                      onClick={() => transitionToSlide(prevIndex)}
                      aria-label="Création précédente"
                    >
                      <ChevronLeft size={13} />
                    </button>
                    <button
                      type="button"
                      className="cinema-mini-arrow"
                      onClick={() => transitionToSlide(nextIndex)}
                      aria-label="Création suivante"
                    >
                      <ChevronRight size={13} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
