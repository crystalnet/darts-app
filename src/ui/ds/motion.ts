// Play timings in ms. Mirrors --dur-turn-hold, --dur-message and --dur-transition in tokens.css (a test keeps them equal).
export const MOTION = { turnHold: 2000, message: 2500, transition: 300 } as const

// True when the user asked for less motion; false where matchMedia is unavailable.
export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}
