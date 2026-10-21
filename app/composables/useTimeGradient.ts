export interface GradientAnchor {
  hour: number
  label: string
  top: string
  mid: string
  bottom: string
}

export interface GradientColors {
  top: string
  mid: string
  bottom: string
}

type RGB = { r: number; g: number; b: number }

function hexToRgb(hex: string): RGB {
  const c = hex.replace('#', '')
  return {
    r: parseInt(c.slice(0, 2), 16),
    g: parseInt(c.slice(2, 4), 16),
    b: parseInt(c.slice(4, 6), 16),
  }
}

// 0–1 floats, ready for gl.uniform3f
export function hexToUnitRgb(hex: string): [number, number, number] {
  const { r, g, b } = hexToRgb(hex)
  return [r / 255, g / 255, b / 255]
}

function rgbToHex({ r, g, b }: RGB): string {
  return (
    '#' +
    [r, g, b]
      .map(v =>
        Math.round(Math.max(0, Math.min(255, v)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

function lerpColor(a: string, b: string, t: number): string {
  const ca = hexToRgb(a)
  const cb = hexToRgb(b)
  return rgbToHex({
    r: ca.r + (cb.r - ca.r) * t,
    g: ca.g + (cb.g - ca.g) * t,
    b: ca.b + (cb.b - ca.b) * t,
  })
}

export function computeGradient(hour: number, anchors: GradientAnchor[]): GradientColors {
  const h = ((hour % 24) + 24) % 24
  const sorted = [...anchors].sort((a, b) => a.hour - b.hour)

  let prev = sorted[sorted.length - 1]
  let next = sorted[0]

  for (let i = 0; i < sorted.length - 1; i++) {
    if (h >= sorted[i].hour && h < sorted[i + 1].hour) {
      prev = sorted[i]
      next = sorted[i + 1]
      break
    }
  }

  const prevHour = prev.hour > next.hour ? prev.hour - 24 : prev.hour
  const t = (h - prevHour) / (next.hour - prevHour)

  return {
    top: lerpColor(prev.top, next.top, t),
    mid: lerpColor(prev.mid, next.mid, t),
    bottom: lerpColor(prev.bottom, next.bottom, t),
  }
}

// top = zenith, bottom = horizon
export const defaultAnchors: GradientAnchor[] = [
  { hour: 0,  label: 'Midnight',  top: '#050714', mid: '#0d1033', bottom: '#131a45' },
  { hour: 4,  label: 'Pre-dawn',  top: '#060a1a', mid: '#0c1225', bottom: '#142035' },
  { hour: 6,  label: 'Sunrise',   top: '#1a1033', mid: '#c0522d', bottom: '#ffb347' },
  { hour: 9,  label: 'Morning',   top: '#3b82c4', mid: '#6db8e8', bottom: '#fde68a' },
  { hour: 12, label: 'Noon',      top: '#1561b4', mid: '#2183dc', bottom: '#63b3f0' },
  { hour: 15, label: 'Afternoon', top: '#1461b0', mid: '#1e78d0', bottom: '#4ba8e8' },
  { hour: 18, label: 'Sunset',    top: '#2d1b5c', mid: '#c0522d', bottom: '#ff9b35' },
  { hour: 20, label: 'Dusk',      top: '#1a0a3a', mid: '#5c1a7a', bottom: '#8b3a9e' },
  { hour: 22, label: 'Night',     top: '#080c1e', mid: '#0f1535', bottom: '#141d42' },
]
