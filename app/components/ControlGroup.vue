<script setup lang="ts">
import type { Light } from '~/stores/lights'

const lightsStore = useLightsStore()
const { lights } = storeToRefs(lightsStore)
const { effectiveState, brightnessOf, setBrightness, toggle } = lightsStore

// Light whose brightness slider is open (one shared slider for all tiles)
const adjusting = ref<Light | null>(null)

function brightnessDetail(light: Light): string | undefined {
  return light.dimmable && effectiveState(light) ? `${brightnessOf(light)}%` : undefined
}
</script>

<template>
  <div class="grid grid-cols-2 gap-3">
    <MediaPlayerControl />
    <template v-if="!lights">
      <div v-for="n in 4" :key="n" class="control-item-simple control-skeleton" />
    </template>
    <template v-else>
      <LightControl
        v-for="light in lights"
        :key="light.entityId"
        :name="light.name"
        icon="lightbulb"
        :active="effectiveState(light)"
        :action="() => toggle(light)"
        :detail="brightnessDetail(light)"
        :adjustable="light.dimmable && light.state !== 'unavailable'"
        @adjust="adjusting = light"
      />
    </template>
  </div>

  <!-- Teleported so the overlay isn't clipped by the sidebar -->
  <Teleport to="body">
    <Transition name="brightness">
      <BrightnessSlider
        v-if="adjusting"
        :name="adjusting.name"
        :value="brightnessOf(adjusting)"
        @change="percent => adjusting && setBrightness(adjusting, percent)"
        @close="adjusting = null"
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

.brightness-enter-active,
.brightness-leave-active {
  transition: opacity 0.2s ease;

  :deep(.brightness__pill) {
    transition: transform 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.2);
  }
}

.brightness-enter-from,
.brightness-leave-to {
  opacity: 0;

  :deep(.brightness__pill) {
    transform: scale(0.85);
  }
}
</style>
