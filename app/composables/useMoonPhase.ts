export interface MoonSettings {
  phase: number
  opacity: number
}

export const moonPhasePresets = {
  new:            { label: 'New Moon',        phase: 0.00 },
  waxingCrescent: { label: 'Waxing Crescent', phase: 0.12 },
  firstQuarter:   { label: 'First Quarter',   phase: 0.25 },
  waxingGibbous:  { label: 'Waxing Gibbous',  phase: 0.38 },
  full:           { label: 'Full Moon',        phase: 0.50 },
  waningGibbous:  { label: 'Waning Gibbous',  phase: 0.63 },
  lastQuarter:    { label: 'Last Quarter',     phase: 0.75 },
  waningCrescent: { label: 'Waning Crescent', phase: 0.88 },
} satisfies Record<string, { label: string; phase: number }>

export type MoonPhaseKey = keyof typeof moonPhasePresets

const SYNODIC_MONTH_DAYS = 29.530588853
// A known new moon: 2000-01-06 18:14 UTC
const REFERENCE_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14)

// 0 = new, 0.5 = full, matching moonPhasePresets
export function moonPhaseForDate(date: Date): number {
  const days = (date.getTime() - REFERENCE_NEW_MOON_MS) / 86_400_000
  const phase = (days / SYNODIC_MONTH_DAYS) % 1
  return phase < 0 ? phase + 1 : phase
}

const TRANSITION_MS = 800

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t
}

export function useMoonPhase(settings: MoonSettings) {
  let rafId: number | null = null

  function applyPhase(key: MoonPhaseKey) {
    const target = moonPhasePresets[key].phase
    const start = settings.phase
    const startTime = performance.now()

    if (rafId !== null) cancelAnimationFrame(rafId)

    function tick(now: number) {
      const t = easeInOut(Math.min(1, (now - startTime) / TRANSITION_MS))
      settings.phase = start + (target - start) * t
      if (t < 1) rafId = requestAnimationFrame(tick)
      else rafId = null
    }

    rafId = requestAnimationFrame(tick)
  }

  function dispose() {
    if (rafId !== null) cancelAnimationFrame(rafId)
  }

  return { applyPhase, dispose }
}
