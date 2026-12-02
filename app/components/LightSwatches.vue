<script setup lang="ts">
import type { Light } from '#shared/types/home'
import { isCurrentSwatch, rgbCss, swatchesFor, type LightSwatch } from '~/utils/lightColor'

// White temperatures and colours a light supports, as round swatches.
// Renders nothing for a light with neither.
const props = defineProps<{ light: Light }>()
const emit = defineEmits<{ pick: [swatch: LightSwatch] }>()

const swatches = computed(() => swatchesFor(props.light))
</script>

<template>
  <div v-if="swatches.length" class="swatches" role="group" :aria-label="`${light.name} colour`">
    <button
      v-for="swatch in swatches"
      :key="swatch.key"
      class="swatches__swatch"
      :class="{ 'swatches__swatch--current': isCurrentSwatch(light, swatch) }"
      :style="{ background: rgbCss(swatch.rgb) }"
      :aria-label="swatch.label"
      :aria-pressed="isCurrentSwatch(light, swatch)"
      @click="emit('pick', swatch)"
    />
  </div>
</template>

<style scoped>
.swatches {
  display: grid;
  grid-template-columns: repeat(4, 3.25rem);
  gap: 0.9rem;
}

.swatches__swatch {
  width: 3.25rem;
  height: 3.25rem;
  padding: 0;
  border: 2px solid var(--white-trans-20);
  border-radius: 50%;
  cursor: pointer;
  transition: transform 0.15s, border-color 0.15s;

  &:active {
    transform: scale(0.92);
  }
}

.swatches__swatch--current {
  border-color: var(--white-trans-100);
  box-shadow: 0 0 0 3px var(--white-trans-30);
}
</style>
