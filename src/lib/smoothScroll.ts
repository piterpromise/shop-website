import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

/**
 * Configuration de défilement natif haute fluidité (Desktop & Mobile) :
 * - Aucune interception `wheel` non-passive (zéro blocage du thread compositeur GPU,
 *   zéro résistance de la molette souris, du trackpad ou du tactile mobile).
 * - Lissage des pics de frame GSAP et optimisation des callbacks ScrollTrigger.
 */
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
