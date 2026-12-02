import React, {
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { CustomEase } from "gsap/CustomEase"
import { ArrowUpRight, ChevronLeft, ChevronRight, Plus, X } from "lucide-react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
  faCrown,
  faDove,
  faFeatherPointed,
  faGem,
  faMoon,
  type IconDefinition,
} from "@fortawesome/free-solid-svg-icons"
import "./CoutureCinemaHero.css"

gsap.registerPlugin(ScrollTrigger, CustomEase)

CustomEase.create("coutureSilk", "0.22, 1, 0.36, 1")
CustomEase.create("coutureExpand", "0.72, 0, 0.24, 1")

export type CoutureSlideIconName = "dove" | "gem" | "crown" | "feather" | "moon"

const SLIDE_ICONS: Record<CoutureSlideIconName, IconDefinition> = {
  dove: faDove,
  gem: faGem,
  crown: faCrown,
  feather: faFeatherPointed,
  moon: faMoon,
}

export interface CoutureHeroSlide {
  name: string
  keyword: string
  iconName: CoutureSlideIconName
  image: string
  stageImage: string
  cardImage: string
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

const AUTOPLAY_DURATION = 7.5
const PORTAL_DURATION = 0.64
const CURSOR_IDLE_RESUME_MS = 450

export default function CoutureCinemaHero({
  slides,
  activeIndex,
  onChangeIndex,
  onPrimaryCta,
}: CoutureCinemaHeroProps) {
  const total = slides.length

  // État local ultra-léger : évite de re-rendre les 7800 lignes de Home.tsx pendant l'animation !
  const [localIndex, setLocalIndex] = useState<number>(activeIndex)
  const [baseIndex, setBaseIndex] = useState<number>(activeIndex)
  const [portalIndex, setPortalIndex] = useState<number>(activeIndex)
  const [hiddenCardIndex, setHiddenCardIndex] = useState<number | null>(null)
  const [noAnimCards, setNoAnimCards] = useState<number[]>([])
  const [isWordHidden, setIsWordHidden] = useState<boolean>(false)
  const [isStoryOpen, setIsStoryOpen] = useState<boolean>(false)

  // Synchroniser si Home.tsx modifie activeIndex depuis l'extérieur (ex. section Contact)
  useEffect(() => {
    if (!isTransitioningRef.current && activeIndex !== localIndexRef.current) {
      setLocalIndex(activeIndex)
      setBaseIndex(activeIndex)
    }
  }, [activeIndex])

  const activeSlide = slides[localIndex]
  const baseSlide = slides[baseIndex]

  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const entranceVeilRef = useRef<HTMLDivElement>(null)
  const baseLayerRef = useRef<HTMLDivElement>(null)
  const baseImgRef = useRef<HTMLImageElement>(null)
  const wordLayerRef = useRef<HTMLDivElement>(null)
  const giantWordRef = useRef<HTMLHeadingElement>(null)
  const fgLayerRef = useRef<HTMLDivElement>(null)
  const fgImgRef = useRef<HTMLImageElement>(null)
  const portalRef = useRef<HTMLDivElement>(null)
  const portalImgRef = useRef<HTMLImageElement>(null)
  const railSlotAnchorRef = useRef<HTMLDivElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const atelierPillRef = useRef<HTMLSpanElement>(null)
  const emblemRef = useRef<HTMLSpanElement>(null)
  const progressFillRef = useRef<HTMLSpanElement>(null)
  const storyWrapRef = useRef<HTMLDivElement>(null)
  const storyPopoverRef = useRef<HTMLDivElement>(null)

  const localIndexRef = useRef<number>(localIndex)
  const isTransitioningRef = useRef<boolean>(false)
  const isCursorMovingRef = useRef<boolean>(false)
  const isStoryOpenRef = useRef<boolean>(false)
  const autoplayTweenRef = useRef<gsap.core.Tween | null>(null)
  const revealTlRef = useRef<gsap.core.Timeline | null>(null)
  const entranceTlRef = useRef<gsap.core.Timeline | null>(null)
  const portalTlRef = useRef<gsap.core.Timeline | null>(null)
  const cursorIdleTimerRef = useRef<number | null>(null)
  const syncParentTimerRef = useRef<number | null>(null)

  localIndexRef.current = localIndex
  isStoryOpenRef.current = isStoryOpen

  // Préchargement & décodage GPU immédiat des textures légères (stage 20-57Ko, card 9-22Ko, fg 32-88Ko)
  useEffect(() => {
    slides.forEach((slide) => {
      ;[slide.stageImage, slide.cardImage, slide.cutoutImage].forEach((src) => {
        const img = new Image()
        img.src = src
        img.decode?.().catch(() => {})
      })
    })
  }, [slides])

  // Panneau "En savoir plus" (pur transform + opacity)
  const closeStory = useCallback(() => {
    const pop = storyPopoverRef.current
    if (!pop || !isStoryOpenRef.current) {
      setIsStoryOpen(false)
      return
    }
    gsap.killTweensOf(pop)
    gsap.to(pop, {
      opacity: 0,
      y: 10,
      scale: 0.96,
      duration: 0.22,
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
      { opacity: 0, y: 14, scale: 0.96 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.34,
        ease: "power3.out",
        force3D: true,
      }
    )
  }, [])

  const toggleStory = useCallback(() => {
    if (isStoryOpenRef.current) closeStory()
    else openStory()
  }, [closeStory, openStory])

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

  // Barre de progression autoplay GSAP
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

  // Entrée cinématique Haute Couture à l'ouverture / reload de la page (100% GPU compositor)
  const playInitialEntrance = useCallback((onReadyForAutoplay: () => void) => {
    const stage = stageRef.current
    const giantWord = giantWordRef.current
    const baseImg = baseImgRef.current
    const fgLayer = fgLayerRef.current
    const fgImg = fgImgRef.current
    const veil = entranceVeilRef.current
    const atelierPill = atelierPillRef.current
    const emblem = emblemRef.current
    if (!stage || !giantWord) return

    entranceTlRef.current?.kill()
    revealTlRef.current?.kill()

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches

    if (reducedMotion) {
      if (veil) gsap.set(veil, { opacity: 0, display: "none" })
      if (fgLayer) gsap.set(fgLayer, { opacity: 1 })
      onReadyForAutoplay()
      return
    }

    const chars = giantWord.querySelectorAll(".cinema-char")
    const visibleCardInners = stage.querySelectorAll(".cinema-rail-card.is-visible .cinema-rail-card-inner")
    const metricItems = stage.querySelectorAll(".cinema-metric-item")
    const leftActions = stage.querySelector(".cinema-hero-left-actions")
    const navPill = stage.querySelector(".cinema-nav-pill")
    const ctaGroup = stage.querySelector(".cinema-cta-group")
    const bottomNodes = [leftActions, navPill, ctaGroup].filter(Boolean)

    const tl = gsap.timeline({
      defaults: { force3D: true },
      onComplete: () => {
        if (veil) gsap.set(veil, { display: "none" })
        if (baseImg) gsap.set(baseImg, { clearProps: "transform" })
        if (fgImg) gsap.set(fgImg, { clearProps: "transform" })
        if (visibleCardInners.length) gsap.set(visibleCardInners, { clearProps: "transform,opacity" })
      },
    })
    entranceTlRef.current = tl

    // Acte I : Levée du voile de soie sombre & léger recul caméra cinématique
    if (veil) {
      gsap.set(veil, { display: "block", opacity: 1 })
      tl.to(
        veil,
        {
          opacity: 0,
          duration: 0.62,
          ease: "power2.out",
        },
        0
      )
    }

    if (baseImg) {
      tl.fromTo(
        baseImg,
        { scale: 1.11 },
        {
          scale: 1,
          duration: 1.32,
          ease: "coutureSilk",
        },
        0
      )
    }

    // Acte II : Séparation 3D du détourage silhouette au premier plan
    if (fgLayer && fgImg) {
      gsap.set(fgLayer, { opacity: 1 })
      tl.fromTo(
        fgImg,
        { scale: 1.07, y: 22, opacity: 0 },
        {
          scale: 1,
          y: 0,
          opacity: 1,
          duration: 1.15,
          ease: "coutureSilk",
        },
        0.06
      )
    } else if (fgLayer) {
      tl.fromTo(fgLayer, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "power2.out" }, 0.06)
    }

    // Acte III : Éclosion monumentale du mot-clé derrière la silhouette (du centre vers les bords)
    if (chars.length) {
      tl.fromTo(
        chars,
        { y: 74, opacity: 0, scale: 0.93 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.92,
          stagger: { each: 0.032, from: "center" },
          ease: "expo.out",
        },
        0.16
      )
    }

    // Acte IV : Signature Atelier (haut gauche) & Sceau Emblème FontAwesome (haut droite)
    if (atelierPill) {
      tl.fromTo(
        atelierPill,
        { x: -20, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.68, ease: "power3.out" },
        0.26
      )
    }

    if (emblem) {
      tl.fromTo(
        emblem,
        { scale: 0.52, rotation: -18, opacity: 0 },
        { scale: 1, rotation: 0, opacity: 0.94, duration: 0.78, ease: "back.out(1.65)" },
        0.3
      )
    }

    // Acte V : Cascade chorégraphiée des 3 cartes à droite (sur .cinema-rail-card-inner, 0 conflit rail)
    if (visibleCardInners.length) {
      tl.fromTo(
        visibleCardInners,
        { y: 46, x: 24, scale: 0.9, opacity: 0 },
        {
          y: 0,
          x: 0,
          scale: 1,
          opacity: 1,
          duration: 0.84,
          stagger: 0.095,
          ease: "coutureSilk",
        },
        0.32
      )
    }

    // Acte VI : Révélation du HUD inférieur (métriques puis boutons d'action)
    if (metricItems.length) {
      tl.fromTo(
        metricItems,
        { y: 22, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.62,
          stagger: 0.07,
          ease: "power3.out",
        },
        0.42
      )
    }

    if (bottomNodes.length) {
      tl.fromTo(
        bottomNodes,
        { y: 24, scale: 0.96, opacity: 0 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          duration: 0.68,
          stagger: 0.075,
          ease: "power3.out",
        },
        0.48
      )
    }

    // Démarre la barre autoplay en douceur une fois le décor posé
    tl.call(onReadyForAutoplay, [], 0.88)
  }, [])

  // Entrée ultra-légère lors d'un changement de slide Next/Prev (100% GPU compositor)
  const playLightReveal = useCallback(() => {
    const stage = stageRef.current
    const giantWord = giantWordRef.current
    const fgLayer = fgLayerRef.current
    const emblem = emblemRef.current
    if (!stage || !giantWord) return

    revealTlRef.current?.kill()
    const chars = giantWord.querySelectorAll(".cinema-char")
    const hudNodes = stage.querySelectorAll(".cinema-reveal-item")

    const tl = gsap.timeline({ defaults: { force3D: true } })
    revealTlRef.current = tl

    if (fgLayer) {
      tl.to(
        fgLayer,
        {
          opacity: 1,
          duration: 0.2,
          ease: "power2.out",
        },
        0
      )
    }

    if (chars.length) {
      tl.fromTo(
        chars,
        { y: 42, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.56,
          stagger: { each: 0.022, from: "center" },
          ease: "power3.out",
        },
        0.02
      )
    }

    if (hudNodes.length) {
      tl.fromTo(
        hudNodes,
        { y: 12, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.46,
          stagger: 0.04,
          ease: "power2.out",
        },
        0.1
      )
    }

    if (emblem) {
      tl.fromTo(
        emblem,
        { scale: 0.78, rotation: -10, opacity: 0 },
        { scale: 1, rotation: 0, opacity: 0.94, duration: 0.48, ease: "back.out(1.5)" },
        0.08
      )
    }
  }, [])

  // Transition 100% GPU COMPOSITOR (0 layout reflow, 0 width/height/left/top animation) :
  // - NEXT : Le portail plein écran s'ouvre via clip-path + transform depuis Carte 1 -> Plein écran,
  //          pendant que les cartes à droite glissent uniquement via translate3d
  // - PREV : Le portail rétrécit via clip-path + transform depuis Plein écran -> Carte 1,
  //          pendant que la slide précédente se dévoile dessous et que les cartes glissent à droite
  const stepSlide = useCallback(
    (dir: "next" | "prev") => {
      if (isTransitioningRef.current) return
      const stage = stageRef.current
      const portal = portalRef.current
      const portalImg = portalImgRef.current
      const slotAnchor = railSlotAnchorRef.current

      const cur = localIndexRef.current
      const targetIdx = dir === "next" ? (cur + 1) % total : (cur - 1 + total) % total

      if (!stage || !portal || !portalImg || !slotAnchor) {
        setLocalIndex(targetIdx)
        setBaseIndex(targetIdx)
        startTransition(() => onChangeIndex(targetIdx))
        return
      }

      isTransitioningRef.current = true
      if (entranceTlRef.current && entranceTlRef.current.isActive()) {
        entranceTlRef.current.progress(1).kill()
      }
      autoplayTweenRef.current?.kill()
      revealTlRef.current?.kill()
      portalTlRef.current?.kill()
      if (syncParentTimerRef.current) window.clearTimeout(syncParentTimerRef.current)

      if (isStoryOpenRef.current) closeStory()

      // Mesure unique avant animation (1 seule lecture géométrique -> 0 layout thrash pendant les 60 frames)
      const stageRect = stage.getBoundingClientRect()
      const cardRect = slotAnchor.getBoundingClientRect()
      const stageW = stageRect.width
      const stageH = stageRect.height
      const L = Math.max(0, cardRect.left - stageRect.left)
      const T = Math.max(0, cardRect.top - stageRect.top)
      const W = cardRect.width
      const H = cardRect.height
      const R = Math.max(0, stageW - L - W)
      const B = Math.max(0, stageH - T - H)

      const cardClip = `inset(${T.toFixed(1)}px ${R.toFixed(1)}px ${B.toFixed(1)}px ${L.toFixed(1)}px round 20px)`
      const fullClip = "inset(0px 0px 0px 0px round 0px)"

      // Cadrage exact du portrait dans la fenêtre de Carte 1
      const portraitWInStage = stageH * 0.56
      const cardScale = Math.max(H / stageH, W / portraitWInStage)
      const cardDx = L + W / 2 - stageW / 2
      const cardDy = T + H / 2 - stageH / 2

      // 1. Sortie instantanée et légère du texte & HUD sortants
      const hudNodes = stage.querySelectorAll(".cinema-reveal-item")
      if (hudNodes.length) {
        gsap.to(hudNodes, {
          opacity: 0,
          y: 8,
          duration: 0.16,
          ease: "power2.in",
          force3D: true,
        })
      }
      if (fgLayerRef.current) {
        gsap.set(fgLayerRef.current, { opacity: 0, x: 0, y: 0 })
      }
      if (baseLayerRef.current) {
        gsap.set(baseLayerRef.current, { x: 0, y: 0 })
      }
      if (wordLayerRef.current) {
        gsap.set(wordLayerRef.current, { x: 0, y: 0 })
      }

      setIsWordHidden(true)

      if (dir === "next") {
        // Base reste sur cur ; le portail agrandit targetIdx depuis Carte 1 -> Plein écran (derrière les cartes suivantes)
        setPortalIndex(targetIdx)
        portalImg.src = slides[targetIdx].stageImage
        gsap.set(portal, {
          zIndex: 4,
          visibility: "visible",
          opacity: 1,
          clipPath: cardClip,
        })
        gsap.set(portalImg, {
          x: cardDx,
          y: cardDy,
          scale: cardScale,
          force3D: true,
        })

        // Les cartes se poussent fluidement vers la gauche (pur translate3d) :
        // cur passe en 4e position masquée sans transition ; targetIdx est porté par le portail
        setNoAnimCards([cur])
        setHiddenCardIndex(targetIdx)
        setLocalIndex(targetIdx)

        const tl = gsap.timeline({
          defaults: { duration: PORTAL_DURATION, ease: "coutureExpand", force3D: true },
          onComplete: () => {
            if (baseImgRef.current) {
              baseImgRef.current.src = slides[targetIdx].stageImage
            }
            setBaseIndex(targetIdx)
            setHiddenCardIndex(null)
            setNoAnimCards([])

            requestAnimationFrame(() => {
              gsap.set(portal, { visibility: "hidden", opacity: 0 })
              setIsWordHidden(false)
              requestAnimationFrame(() => {
                playLightReveal()
              })
            })

            isTransitioningRef.current = false
            startAutoplayProgress(() => stepSlide("next"))

            // Synchroniser Home.tsx (section Contact) en arrière-plan APRÈS la fin de l'animation !
            syncParentTimerRef.current = window.setTimeout(() => {
              startTransition(() => onChangeIndex(targetIdx))
            }, 450)
          },
        })
        portalTlRef.current = tl

        tl.to(portal, { clipPath: fullClip }, 0).to(
          portalImg,
          { x: 0, y: 0, scale: 1 },
          0
        )
      } else {
        // PREV : Base affiche immédiatement targetIdx dessous ; le portail rétrécit cur depuis Plein écran -> Carte 1 !
        if (baseImgRef.current) {
          baseImgRef.current.src = slides[targetIdx].stageImage
        }
        setBaseIndex(targetIdx)
        setPortalIndex(cur)
        portalImg.src = slides[cur].stageImage
        gsap.set(portal, {
          zIndex: 16,
          visibility: "visible",
          opacity: 1,
          clipPath: fullClip,
        })
        gsap.set(portalImg, {
          x: 0,
          y: 0,
          scale: 1,
          force3D: true,
        })

        // Les cartes 1, 2, 3 glissent fluidement vers la droite ; cur attend caché en Carte 1 pour prendre le relais
        setNoAnimCards([cur, targetIdx])
        setHiddenCardIndex(cur)
        setLocalIndex(targetIdx)

        const tl = gsap.timeline({
          defaults: { duration: PORTAL_DURATION, ease: "coutureExpand", force3D: true },
          onComplete: () => {
            setHiddenCardIndex(null)
            setNoAnimCards([])

            requestAnimationFrame(() => {
              gsap.set(portal, { visibility: "hidden", opacity: 0 })
              setIsWordHidden(false)
              requestAnimationFrame(() => {
                playLightReveal()
              })
            })

            isTransitioningRef.current = false
            startAutoplayProgress(() => stepSlide("next"))

            syncParentTimerRef.current = window.setTimeout(() => {
              startTransition(() => onChangeIndex(targetIdx))
            }, 450)
          },
        })
        portalTlRef.current = tl

        tl.to(portal, { clipPath: cardClip }, 0).to(
          portalImg,
          { x: cardDx, y: cardDy, scale: cardScale },
          0
        )
      }
    },
    [slides, total, closeStory, onChangeIndex, playLightReveal, startAutoplayProgress]
  )

  const handlePreviewCardClick = useCallback(
    (slot: number) => {
      if (isTransitioningRef.current) return
      if (slot >= 1 && slot <= 3) {
        stepSlide("next")
      }
    },
    [stepSlide]
  )

  // Initialisation StrictMode-safe au chargement / reload avec chorégraphie d'entrée cinématique
  useLayoutEffect(() => {
    playInitialEntrance(() => {
      startAutoplayProgress(() => stepSlide("next"))
    })

    return () => {
      entranceTlRef.current?.kill()
      revealTlRef.current?.kill()
      portalTlRef.current?.kill()
      autoplayTweenRef.current?.kill()
      if (cursorIdleTimerRef.current) window.clearTimeout(cursorIdleTimerRef.current)
      if (syncParentTimerRef.current) window.clearTimeout(syncParentTimerRef.current)
    }
  }, [playInitialEntrance, startAutoplayProgress, stepSlide])

  // Pause/reprise de l'autoplay quand le panneau "En savoir plus" s'ouvre/ferme
  useEffect(() => {
    if (!autoplayTweenRef.current) return
    if (isStoryOpen) {
      autoplayTweenRef.current.pause()
    } else if (!isTransitioningRef.current && !isCursorMovingRef.current) {
      autoplayTweenRef.current.resume()
    }
  }, [isStoryOpen])

  // GSAP ScrollTrigger ultra-léger (uniquement yPercent + opacity GPU, zéro scale sur le texte)
  useEffect(() => {
    const stage = stageRef.current
    const baseLayer = baseLayerRef.current
    const wordLayer = wordLayerRef.current
    const fgLayer = fgLayerRef.current
    const hud = hudRef.current
    if (!stage || !baseLayer || !wordLayer || !fgLayer || !hud) return

    const ctx = gsap.context(() => {
      gsap
        .timeline({
          scrollTrigger: {
            trigger: stage,
            start: "top top",
            end: "bottom top",
            scrub: 0.35,
            invalidateOnRefresh: true,
          },
        })
        .to([baseLayer, fgLayer], { yPercent: 4, ease: "none", force3D: true }, 0)
        .to(wordLayer, { yPercent: 30, opacity: 0.05, ease: "none", force3D: true }, 0)
        .to(hud, { y: 22, opacity: 0.05, ease: "none", force3D: true }, 0)
    }, stage)

    return () => ctx.revert()
  }, [])

  // Pause barre au mouvement curseur -> reprise automatique dès l'arrêt + micro-parallaxe zero-allocation
  useEffect(() => {
    const stage = stageRef.current
    const baseLayer = baseLayerRef.current
    const wordLayer = wordLayerRef.current
    const fgLayer = fgLayerRef.current
    if (!stage || !baseLayer || !wordLayer || !fgLayer) return

    const isCoarse = window.matchMedia("(pointer: coarse)").matches
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const enableParallax = !isCoarse && !reducedMotion

    const baseX = enableParallax ? gsap.quickTo(baseLayer, "x", { duration: 0.65, ease: "power3.out" }) : null
    const baseY = enableParallax ? gsap.quickTo(baseLayer, "y", { duration: 0.65, ease: "power3.out" }) : null
    const fgX = enableParallax ? gsap.quickTo(fgLayer, "x", { duration: 0.65, ease: "power3.out" }) : null
    const fgY = enableParallax ? gsap.quickTo(fgLayer, "y", { duration: 0.65, ease: "power3.out" }) : null
    const wordX = enableParallax ? gsap.quickTo(wordLayer, "x", { duration: 0.8, ease: "power3.out" }) : null
    const wordY = enableParallax ? gsap.quickTo(wordLayer, "y", { duration: 0.8, ease: "power3.out" }) : null

    let rafPending = false
    let lastClientX = 0
    let lastClientY = 0

    const resumeAfterIdle = () => {
      isCursorMovingRef.current = false
      if (!isTransitioningRef.current && !isStoryOpenRef.current) {
        autoplayTweenRef.current?.resume()
      }
    }

    const applyParallax = () => {
      rafPending = false
      if (isTransitioningRef.current || !baseX || !baseY || !fgX || !fgY || !wordX || !wordY) return
      const rect = stage.getBoundingClientRect()
      const nx = (lastClientX - rect.left) / rect.width - 0.5
      const ny = (lastClientY - rect.top) / rect.height - 0.5

      const tx = nx * -8
      const ty = ny * -5
      baseX(tx)
      baseY(ty)
      fgX(tx)
      fgY(ty)
      wordX(nx * 14)
      wordY(ny * 8)
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        if (!isCursorMovingRef.current) {
          isCursorMovingRef.current = true
          autoplayTweenRef.current?.pause()
        }
        if (cursorIdleTimerRef.current) window.clearTimeout(cursorIdleTimerRef.current)
        cursorIdleTimerRef.current = window.setTimeout(resumeAfterIdle, CURSOR_IDLE_RESUME_MS)
      }

      if (!enableParallax || isTransitioningRef.current) return
      lastClientX = e.clientX
      lastClientY = e.clientY
      if (!rafPending) {
        rafPending = true
        requestAnimationFrame(applyParallax)
      }
    }

    const onLeave = () => {
      if (cursorIdleTimerRef.current) {
        window.clearTimeout(cursorIdleTimerRef.current)
        cursorIdleTimerRef.current = null
      }
      resumeAfterIdle()

      if (baseX && baseY && fgX && fgY && wordX && wordY) {
        baseX(0)
        baseY(0)
        fgX(0)
        fgY(0)
        wordX(0)
        wordY(0)
      }
    }

    stage.addEventListener("pointermove", onMove, { passive: true })
    stage.addEventListener("pointerleave", onLeave, { passive: true })
    return () => {
      stage.removeEventListener("pointermove", onMove)
      stage.removeEventListener("pointerleave", onLeave)
      if (cursorIdleTimerRef.current) window.clearTimeout(cursorIdleTimerRef.current)
    }
  }, [])

  const formattedCurrent = String(localIndex + 1).padStart(2, "0")
  const formattedTotal = String(total).padStart(2, "0")
  const activeEmblemIcon = SLIDE_ICONS[activeSlide.iconName] || faGem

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
      <div ref={stageRef} className="cinema-hero-stage">
        {/* VOILE DE SOIE D'OUVERTURE (100% GPU OPACITY, ZÉRO FLASH AU RELOAD) */}
        <div ref={entranceVeilRef} className="cinema-entrance-veil" aria-hidden="true" />

        {/* PLAN 1 : IMAGE PLEIN ÉCRAN PRÉ-COMPOSÉE (1 SEULE TEXTURE GPU, 0 MASK, 0 BLUR) */}
        <div ref={baseLayerRef} className="cinema-stage-base-layer">
          <img
            ref={baseImgRef}
            src={baseSlide.stageImage}
            alt={baseSlide.name}
            className="cinema-stage-img"
            loading="eager"
            decoding="sync"
          />
        </div>

        {/* PORTAIL GPU EXPAND (NEXT) / SHRINK (PREV) — CLIP-PATH + TRANSFORM PURS (0 LAYOUT) */}
        <div ref={portalRef} className="cinema-stage-portal" aria-hidden="true">
          <img
            ref={portalImgRef}
            src={slides[portalIndex].stageImage}
            alt=""
            className="cinema-portal-img"
            loading="eager"
            decoding="sync"
          />
        </div>

        {/* VOILE ATMOSPHÉRIQUE SOBRE */}
        <div className="cinema-hero-atmosphere" aria-hidden="true" />

        {/* PLAN 2 : MOT-CLÉ MONUMENTAL CAMOUFLÉ DERRIÈRE LA SILHOUETTE (CARACTÈRES DÉCLARATIFS, 0 SPLITTEXT REFLOW) */}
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
            {activeSlide.keyword.split("").map((char, cIdx) => (
              <span key={`${activeSlide.keyword}-${cIdx}`} className="cinema-char">
                {char}
              </span>
            ))}
          </h1>
        </div>

        {/* PLAN 3 : DÉTOURAGE ALPHA HD ALIGNÉ AU PIXEL (1600x900) AU-DESSUS DU MOT-CLÉ */}
        <div ref={fgLayerRef} className="cinema-hero-fg-layer" aria-hidden="true">
          <img
            ref={fgImgRef}
            src={activeSlide.cutoutImage}
            alt=""
            className="cinema-fg-img"
            loading="eager"
            decoding="sync"
          />
        </div>

        {/* VIGNETTE INFÉRIEURE DOUCE */}
        <div className="cinema-hero-bottom-vignette" aria-hidden="true" />

        {/* RAIL DES 4 CARTES À DROITE (3 VISIBLES ÉLARGIES + 4e MASQUÉE) — TRANSLATE3D PUR 60-120FPS */}
        <div className="cinema-cards-rail" aria-label="Créations suivantes">
          {/* Repère invisible exact de Carte 1 pour le portail GPU */}
          <div ref={railSlotAnchorRef} className="cinema-rail-anchor" aria-hidden="true" />

          {slides.map((slide, idx) => {
            const slot = (idx - localIndex + total) % total
            const isVisibleCard = slot >= 1 && slot <= 3
            const isMaskedFourth = slot === 4
            const isHiddenByPortal = hiddenCardIndex === idx
            const disableTransition = noAnimCards.includes(idx)

            // Position horizontale en unités de carte : slot 1 -> 0, slot 2 -> 1, slot 3 -> 2, slot 4/0 -> 3
            const posIndex = slot === 0 ? 3 : slot - 1

            return (
              <div
                key={slide.name}
                data-slot={slot}
                className={`cinema-rail-card ${isVisibleCard ? "is-visible" : ""} ${
                  isMaskedFourth ? "is-masked" : ""
                } ${isHiddenByPortal ? "is-portal-hidden" : ""} ${
                  disableTransition ? "no-transition" : ""
                }`}
                style={{ "--pos": posIndex } as React.CSSProperties}
                onClick={isVisibleCard ? () => handlePreviewCardClick(slot) : undefined}
                role={isVisibleCard ? "button" : undefined}
                tabIndex={isVisibleCard ? 0 : -1}
                aria-label={isVisibleCard ? `Afficher la création : ${slide.name}` : undefined}
                onKeyDown={
                  isVisibleCard
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          handlePreviewCardClick(slot)
                        }
                      }
                    : undefined
                }
              >
                <div className="cinema-rail-card-inner">
                  <img
                    src={slide.cardImage}
                    alt={slide.name}
                    className="cinema-rail-card-img"
                    loading="eager"
                    decoding="async"
                  />
                  <div className="cinema-card-caption" aria-hidden="true">
                    <span className="cinema-card-num">{String(idx + 1).padStart(2, "0")}</span>
                    <span className="cinema-card-keyword">{slide.keyword}</span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* OVERLAY HUD ÉDITORIAL */}
        <div ref={hudRef} className="cinema-hero-hud">
          {/* Barre supérieure : Atelier à gauche | Grand Emblème FontAwesome unique sans hover à droite */}
          <div className="cinema-hero-top-bar">
            <span ref={atelierPillRef} className="cinema-hero-atelier-pill cinema-reveal-item">
              <span className="cinema-pill-dot" />
              Atelier de Couture · Yaoundé
            </span>

            <span
              ref={emblemRef}
              className="cinema-hero-emblem cinema-reveal-item"
              aria-label={activeSlide.name}
              title={activeSlide.name}
            >
              <FontAwesomeIcon icon={activeEmblemIcon} />
            </span>
          </div>

          {/* Barre inférieure : Gauche (Métriques + En savoir plus) | Droite (Navigation Prev/Next + Gros CTA) */}
          <div className="cinema-hero-bottom-bar">
            <div ref={storyWrapRef} className="cinema-hero-left-col">
              {/* Panneau descriptif ("En savoir plus") */}
              <div
                ref={storyPopoverRef}
                className="cinema-story-popover"
                style={{ display: "none", opacity: 0 }}
                role="dialog"
                aria-label={`Histoire de ${activeSlide.name}`}
              >
                <div className="cinema-story-head">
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
                <p className="cinema-story-text">{activeSlide.desc}</p>
              </div>

              {/* Métriques Couture */}
              <div className="cinema-hero-metrics cinema-reveal-item" aria-label="Repères de la Maison">
                <div className="cinema-metric-item">
                  <span className="cinema-metric-val">28 pts</span>
                  <span className="cinema-metric-label">Patronage sur-mesure</span>
                </div>
                <div className="cinema-metric-item">
                  <span className="cinema-metric-val">100%</span>
                  <span className="cinema-metric-label">Façon main atelier</span>
                </div>
                <div className="cinema-metric-item">
                  <span className="cinema-metric-val">32+</span>
                  <span className="cinema-metric-label">Silhouettes couture</span>
                </div>
              </div>

              {/* Bouton gauche "En savoir plus" + devise */}
              <div className="cinema-hero-left-actions cinema-reveal-item">
                <button
                  type="button"
                  className={`cinema-learn-more-btn ${isStoryOpen ? "is-open" : ""}`}
                  onClick={toggleStory}
                  aria-expanded={isStoryOpen}
                >
                  <span>{isStoryOpen ? "Refermer" : "En savoir plus"}</span>
                  <span className="cinema-learn-icon" aria-hidden="true">
                    <Plus size={14} strokeWidth={2.2} />
                  </span>
                </button>

                <p className="cinema-hero-motto">
                  Les principes de la haute couture au service de toutes les familles.
                </p>
              </div>
            </div>

            {/* DROITE : Pilule Prev/Next + Barre progression + Gros CTA */}
            <div className="cinema-hero-right-col cinema-reveal-item">
              <div className="cinema-nav-pill">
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

              <button type="button" className="cinema-cta-group" onClick={onPrimaryCta}>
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
