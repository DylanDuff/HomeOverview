const TWILIGHT_MS = 60 * 60 * 1000

// Roughly how light it is outside, from today's real sunrise and sunset:
// dusk is the hour either side of each. For themes that draw the time of
// day in a few flat colours; Sky's shaders have their own scale (solarTime).
export function useDaylight() {
  const { now, hour } = useDateTime()
  const { data: weather } = storeToRefs(useWeatherStore())

  return computed<'day' | 'dusk' | 'night'>(() => {
    if (!weather.value) return hour.value >= 6 && hour.value < 18 ? 'day' : 'night'
    const { sunrise, sunset } = weather.value.city
    const sinceSunrise = now.value - sunrise * 1000
    const untilSunset = sunset * 1000 - now.value
    if (Math.min(Math.abs(sinceSunrise), Math.abs(untilSunset)) < TWILIGHT_MS) return 'dusk'
    return sinceSunrise > 0 && untilSunset > 0 ? 'day' : 'night'
  })
}
