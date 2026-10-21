// The scene shaders and gradient anchors run on a fixed "scene clock":
// pre-dawn 4:00, sunrise 6:00, sunset 18:00, full night 22:00. This maps the
// real local clock onto it using actual sunrise/sunset (so seasons and DST
// line up), with twilight pinned to a real duration rather than stretched
// across the whole night — otherwise sunset colours linger for hours.

// Sunset → end of astronomical twilight at Sydney's latitude is ~1.5h
// year-round; dawn mirrors it.
const TWILIGHT_HOURS = 1.5

// [real local hour, scene hour] pairs, built for one 24h cycle
function keypoints(sunrise: number, sunset: number): [number, number][] {
  const dawn = sunrise - TWILIGHT_HOURS
  return [
    [dawn, 4],
    [sunrise, 6],
    [sunset, 18],
    [sunset + TWILIGHT_HOURS, 22],
    [dawn + 24, 28],
  ]
}

export function toSolarHour(hour: number, sunrise: number, sunset: number): number {
  if (sunset - sunrise <= TWILIGHT_HOURS * 2) return hour

  const points = keypoints(sunrise, sunset)
  const start = points[0]![0]
  // Shift into [start, start + 24) so a single pass over the points covers it
  const h = start + ((((hour - start) % 24) + 24) % 24)

  for (let i = 0; i < points.length - 1; i++) {
    const [realA, sceneA] = points[i]!
    const [realB, sceneB] = points[i + 1]!
    if (h <= realB) {
      const t = (h - realA) / (realB - realA)
      return (sceneA + (sceneB - sceneA) * t) % 24
    }
  }
  return hour
}

// Local clock hour (fractional) of a unix timestamp in seconds
export function localHourOf(unixSeconds: number): number {
  const date = new Date(unixSeconds * 1000)
  return date.getHours() + date.getMinutes() / 60
}
