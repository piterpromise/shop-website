import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)


export function initUnifiedSmoothScroll(): () => void {
  if (typeof window === "undefined") return () => {}

  ScrollTrigger.config({
    ignoreMobileResize: true,
    limitCallbacks: true,
  })

  // Évite les sauts brusques d'animation après un changement d'onglet ou un pic CPU
  gsap.ticker.lagSmoothing(500, 33)

  return () => {}
}
