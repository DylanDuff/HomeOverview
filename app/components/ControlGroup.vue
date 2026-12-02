<script setup lang="ts">
import type { Device, Light } from '#shared/types/home'
import { domainOf } from '#shared/utils/devices'
import type { LightSwatch } from '~/utils/lightColor'

// The side panel's Home page: the household's chosen HA entities in their
// saved order (stores/homePanel.ts, edited in Settings). An entity HA
// doesn't currently report (removed, or not loaded yet) is skipped.
const settings = useSettingsStore()
const { entities } = storeToRefs(useHomePanelStore())
const lightsStore = useLightsStore()
const { lights } = storeToRefs(lightsStore)
const { effectiveState, brightnessOf, setBrightness, setColor, toggle } = lightsStore
const devicesStore = useDevicesStore()
const { byId: devicesById } = storeToRefs(devicesStore)

type Tile =
  | { kind: 'media', id: string }
  | { kind: 'light', id: string, light: Light }
  | { kind: 'device', id: string, device: Device }

const tiles = computed<Tile[]>(() => {
  const lightsById = new Map((lights.value ?? []).map(light => [light.entityId, light]))
  return (entities.value ?? []).flatMap((id): Tile[] => {
    const domain = domainOf(id)
    if (domain === 'media_player') return [{ kind: 'media', id }]
    const light = domain === 'light' ? lightsById.get(id) : undefined
    if (light) return [{ kind: 'light', id, light }]
    const device = devicesById.value.get(id)
    return device ? [{ kind: 'device', id, device }] : []
  })
})

// The control whose overlay is open (one at a time). Kept by id so the
// overlay follows live updates to that entity.
const adjustingId = ref<string | null>(null)
const adjusting = computed(() => tiles.value.find(tile => tile.id === adjustingId.value) ?? null)
const adjustingLight = computed(() => (adjusting.value?.kind === 'light' ? adjusting.value.light : null))
const adjustingClimate = computed(() => (adjusting.value?.kind === 'device' && adjusting.value.device.climate ? adjusting.value.device : null))

function lightDetail(light: Light): string | undefined {
  if (light.state === 'unavailable') return 'Unavailable'
  return light.dimmable && effectiveState(light) ? `${brightnessOf(light)}%` : undefined
}

function lightAdjustable(light: Light): boolean {
  return light.state !== 'unavailable' && (light.dimmable || light.supportsColor || light.temperatureRange !== null)
}

async function tapDevice(device: Device) {
  if (device.available) await devicesStore.tap(device)
}

function pickSwatch(light: Light, swatch: LightSwatch) {
  setColor(light, swatch.color, swatch.rgb)
}
</script>

<template>
  <div class="grid grid-cols-2 gap-3">
    <template v-if="!entities || !lights">
      <div class="control-item-complex control-skeleton" />
      <div v-for="n in 4" :key="n" class="control-item-simple control-skeleton" />
    </template>
    <template v-else>
      <template v-for="tile in tiles" :key="tile.id">
        <MediaPlayerControl v-if="tile.kind === 'media'" />
        <LightControl
          v-else-if="tile.kind === 'light'"
          :name="tile.light.name"
          icon="lightbulb"
          :active="effectiveState(tile.light)"
          :action="() => toggle(tile.light)"
          :detail="lightDetail(tile.light)"
          :adjustable="lightAdjustable(tile.light)"
          @adjust="adjustingId = tile.id"
        />
        <LightControl
          v-else
          :name="tile.device.name"
          :icon="deviceIcon(tile.device)"
          :active="devicesStore.isActive(tile.device)"
          :action="() => tapDevice(tile.device)"
          :detail="deviceDetail(tile.device)"
          :adjustable="tile.device.available && tile.device.climate !== null"
          @adjust="adjustingId = tile.id"
        />
      </template>
    </template>
  </div>

  <button class="control-edit" @click="settings.open()">
    <AppIcon name="tuning-2" :size="18" />
    Edit devices
  </button>

  <!-- Teleported so the overlay isn't clipped by the sidebar -->
  <Teleport to="body">
    <Transition name="control-overlay">
      <BrightnessSlider
        v-if="adjustingLight"
        :name="adjustingLight.name"
        :value="brightnessOf(adjustingLight)"
        :fill="adjustingLight.state === 'on' ? adjustingLight.rgb : null"
        @change="percent => adjustingLight && setBrightness(adjustingLight, percent)"
        @close="adjustingId = null"
      >
        <LightSwatches :light="adjustingLight" @pick="swatch => adjustingLight && pickSwatch(adjustingLight, swatch)" />
      </BrightnessSlider>
      <ClimateControl
        v-else-if="adjustingClimate"
        :device="adjustingClimate"
        @temperature="value => adjustingClimate && devicesStore.setTemperature(adjustingClimate, value)"
        @mode="mode => adjustingClimate && devicesStore.setHvacMode(adjustingClimate, mode)"
        @close="adjustingId = null"
      />
    </Transition>
  </Teleport>
</template>

<style scoped>
.control-skeleton {
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.control-edit {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  width: 100%;
  height: 2.75rem;
  margin-top: 0.75rem;
  border: none;
  border-radius: 999px;
  background: none;
  font: inherit;
  font-size: var(--text-sm);
  color: var(--white-trans-50);
  cursor: pointer;

  &:active {
    background: var(--white-trans-10);
  }
}

.control-overlay-enter-active,
.control-overlay-leave-active {
  transition: opacity 0.2s ease;

  :deep(.control-overlay__content) {
    transition: transform 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.2);
  }
}

.control-overlay-enter-from,
.control-overlay-leave-to {
  opacity: 0;

  :deep(.control-overlay__content) {
    transform: scale(0.85);
  }
}
</style>
