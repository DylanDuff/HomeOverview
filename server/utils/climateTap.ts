// A tap on a climate tile only means "on". Left to itself Home Assistant
// picks the mode (heat, for the aircon), so the server chooses cool or heat
// from the outside temperature; the aircon doesn't measure the room.

// Same reading as Home Assistant's "cool on hot weekday afternoons" automation
const OUTSIDE_TEMPERATURE_ENTITY = 'weather.forecast_home'

// Outside temperature (°C) from which a tap cools; below it, it heats. Lower
// than that automation's 28: it decides whether to run at all, while a tap
// has already decided and only needs a direction.
const COOL_FROM = 20

async function outsideTemperature(): Promise<number> {
  const state = await haFetch<HaState>(`/api/states/${OUTSIDE_TEMPERATURE_ENTITY}`).catch(() => null)
  const reading = state?.attributes.temperature
  if (typeof reading === 'number') return reading
  // The forecast the dashboard shows; its first entry is the nearest one
  const forecast = await $fetch('/api/weather').catch(() => null)
  const nearest = forecast?.list[0]?.main.temp
  if (nearest !== undefined) return nearest
  // Better to stay off than to heat a hot house
  throw createError({ statusCode: 503, message: 'No outside temperature to choose heat or cool from' })
}

// The hvac mode a tap should start, or null when the device doesn't offer
// both cool and heat (then there's nothing to choose)
export async function tapHvacMode(entityId: string): Promise<'cool' | 'heat' | null> {
  const { attributes } = await haFetch<HaState>(`/api/states/${entityId}`)
  const modes = attributes.hvac_modes ?? []
  if (!modes.includes('cool') || !modes.includes('heat')) return null
  return await outsideTemperature() >= COOL_FROM ? 'cool' : 'heat'
}
