export interface Light {
  entityId: string
  name: string
  state: 'on' | 'off' | 'unavailable'
  brightness: number | null  // 0-255, null while off
  colorTemp: number | null   // mireds
  dimmable: boolean
}

interface HaState {
  entity_id: string
  state: string
  attributes: {
    friendly_name?: string
    brightness?: number
    color_temp?: number
    supported_color_modes?: string[]
  }
}

function toLight(s: HaState): Light {
  return {
    entityId: s.entity_id,
    name: s.attributes.friendly_name ?? s.entity_id,
    state: (s.state as Light['state']),
    brightness: s.attributes.brightness ?? null,
    colorTemp: s.attributes.color_temp ?? null,
    // Every mode except plain on/off supports brightness
    dimmable: (s.attributes.supported_color_modes ?? []).some(mode => mode !== 'onoff'),
  }
}

export default cached(async (): Promise<Light[]> => {
  const states = await haFetch<HaState[]>('/api/states')

  return states
    .filter(s => s.entity_id.startsWith('light.'))
    .map(toLight)
}, 30) // 30 seconds
