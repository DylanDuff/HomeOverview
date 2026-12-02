// Home Assistant's entity, device and area registries, as last loaded by the
// live connection (haLive.ts). Two jobs:
//   names: a state's friendly_name is missing whenever HA writes a placeholder
//          state (integration reloading, device offline). Entities named after
//          their device (has_entity_name with no own name, e.g. Matter bulbs)
//          then show their raw entity id. The registry still knows the name.
//   picker: area and visibility for the side panel's entity list.
// Empty until the live connection has loaded it once.

export interface HaEntityEntry {
  entity_id: string
  device_id: string | null
  area_id: string | null
  name: string | null
  original_name: string | null
  has_entity_name: boolean
  hidden_by: string | null
  disabled_by: string | null
  entity_category: string | null
}

export interface HaDeviceEntry {
  id: string
  name: string | null
  name_by_user: string | null
  area_id: string | null
}

export interface HaAreaEntry {
  area_id: string
  name: string
}

interface RegistryEntry {
  name: string | null
  area: string | null
  // Hidden in HA, disabled, or a config/diagnostic entity: not offered in the picker
  secondary: boolean
}

let entries = new Map<string, RegistryEntry>()

// Mirrors HA's own friendly name rule (Entity._friendly_name_internal)
function entityName(entity: HaEntityEntry, device: HaDeviceEntry | undefined): string | null {
  const own = entity.name ?? entity.original_name
  if (!entity.has_entity_name) return own
  const deviceName = device ? (device.name_by_user ?? device.name) : null
  if (!deviceName) return own
  return own ? `${deviceName} ${own}` : deviceName
}

export function setRegistry(entities: HaEntityEntry[], devices: HaDeviceEntry[], areas: HaAreaEntry[]) {
  const deviceById = new Map(devices.map(device => [device.id, device]))
  const areaName = new Map(areas.map(area => [area.area_id, area.name]))
  entries = new Map(entities.map((entity) => {
    const device = entity.device_id ? deviceById.get(entity.device_id) : undefined
    const areaId = entity.area_id ?? device?.area_id ?? null
    return [entity.entity_id, {
      name: entityName(entity, device),
      area: areaId ? areaName.get(areaId) ?? null : null,
      secondary: Boolean(entity.hidden_by || entity.disabled_by || entity.entity_category),
    }]
  }))
}

export function registryEntry(entityId: string): RegistryEntry | undefined {
  return entries.get(entityId)
}

// "light.nanoleaf_wi_fi_a19_a60" → "Nanoleaf Wi Fi A19 A60": last resort
export function prettyEntityId(entityId: string): string {
  const objectId = entityId.slice(entityId.indexOf('.') + 1)
  return objectId.split('_').filter(Boolean).map(word => word[0]!.toUpperCase() + word.slice(1)).join(' ')
}
