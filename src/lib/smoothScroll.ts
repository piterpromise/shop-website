import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

/**
 * Synchroniseur de scroll universel :
 * - Molette de souris filaire (crans discrets) : lissage exponentiel 60–120 FPS via gsap.ticker
 *   synchronisé avec ScrollTrigger (supprime les saccades de 100–120px par cran).
 * - Pavé tactile (trackpad haute précision) : conserve l'inertie native OS sans double-lissage.
 * - Tactile mobile : conserve le momentum natif iOS/Android sans interception.
 */
function canAncestorScroll(target: EventTarget | null, deltaY: number): boolean {
  let el = target instanceof HTMLElement ? target : null
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.hasAttribute("data-lenis-prevent")) {
      return true
    }
    const style = window.getComputedStyle(el)
    const overflowY = style.overflowY
    if (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") {
      const scrollable = el.scrollHeight - el.clientHeight > 2
      if (scrollable) {
        const atTop = el.scrollTop <= 1
        const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1
        if ((deltaY < 0 && !atTop) || (deltaY > 0 && !atBottom)) {
          return true
        }
      }
    }
    el = el.parentElement
  }
  return false
}

function isWiredMouseWheel(e: WheelEvent): boolean {
  // Mode ligne (Firefox/Windows) ou page : toujours une molette physique
  if (e.deltaMode === 1 || e.deltaMode === 2) return true
  // Mode pixel : une souris filaire envoie des crans verticaux discrets (>= 48px, deltaX === 0)
  if (e.deltaX !== 0) return false
  const absY = Math.abs(e.deltaY)
  return absY >= 48 && Number.isInteger(e.deltaY)
}

export function initUnifiedSmoothScroll(): () => void {
  if (typeof window === "undefined") return () => {}

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
  let currentY = window.scrollY
  let targetY = window.scrollY
  let isAnimating = false
  let isProgrammatic = false

  const getMaxScroll = () =>
    Math.max(0, document.documentElement.scrollHeight - window.innerHeight)

  const stopAnimation = () => {
    isAnimating = false
    currentY = window.scrollY
    targetY = window.scrollY
  }

  const onTick = (_time: number, deltaTime: number) => {
    if (!isAnimating) return
    const maxY = getMaxScroll()
    targetY = Math.max(0, Math.min(maxY, targetY))

    const dt = Math.min(deltaTime / 1000, 0.05)
    // Facteur d'amortissement indépendant du taux de rafraîchissement (60/120/144Hz)
    const ease = 1 - Math.exp(-11.5 * dt)
    currentY += (targetY - currentY) * ease

    if (Math.abs(targetY - currentY) < 0.45) {
      currentY = targetY
      isAnimating = false
    }

    isProgrammatic = true
    window.scrollTo({ top: currentY, behavior: "instant" as ScrollBehavior })
    ScrollTrigger.update()
    isProgrammatic = false
  }

  const onWheel = (e: WheelEvent) => {
    if (reducedMotion.matches || e.ctrlKey || e.metaKey || e.altKey) return
    // Ne jamais bloquer le scroll si le body est verrouillé (modale ouverte)
    if (document.body.style.overflow === "hidden" || document.documentElement.style.overflow === "hidden") {
      stopAnimation()
      return
    }
    if (canAncestorScroll(e.target, e.deltaY)) {
      stopAnimation()
      return
    }

    if (!isWiredMouseWheel(e)) {
      // Pavé tactile : laisser l'inertie native OS glisser sans conflit
      if (isAnimating) stopAnimation()
      return
    }

    e.preventDefault()

    const linePx = 34
    let deltaPx = e.deltaY
    if (e.deltaMode === 1) deltaPx = e.deltaY * linePx
    else if (e.deltaMode === 2) deltaPx = e.deltaY * window.innerHeight * 0.85

    if (!isAnimating) {
      currentY = window.scrollY
      targetY = window.scrollY
    }

    const maxY = getMaxScroll()
    targetY = Math.max(0, Math.min(maxY, targetY + deltaPx * 1.04))
    isAnimating = true
  }

  const onScroll = () => {
    if (isProgrammatic) return
    // Synchronise immédiatement en cas de scroll natif (trackpad, tactile, barre de défilement, ancre)
    currentY = window.scrollY
    targetY = window.scrollY
    if (isAnimating) isAnimating = false
    ScrollTrigger.update()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) {
      stopAnimation()
    }
  }

  gsap.ticker.add(onTick)
  window.addEventListener("wheel", onWheel, { passive: false })
  window.addEventListener("scroll", onScroll, { passive: true })
  window.addEventListener("touchstart", stopAnimation, { passive: true })
  window.addEventListener("pointerdown", stopAnimation, { passive: true })
  window.addEventListener("keydown", onKeyDown, { passive: true })

  return () => {
    gsap.ticker.remove(onTick)
    window.removeEventListener("wheel", onWheel)
    window.removeEventListener("scroll", onScroll)
    window.removeEventListener("touchstart", stopAnimation)
    window.removeEventListener("pointerdown", stopAnimation)
    window.removeEventListener("keydown", onKeyDown)
  }
}
