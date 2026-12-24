<script setup lang="ts">
import type { WeatherCondition } from '~/stores/weather'
import { THEME_PARTS } from '~/utils/themeParts'

// The icon for an OpenWeather condition, by day or night. A theme can draw
// it with a component of its own (THEME_PARTS weatherIcon), and make every
// one larger with --weather-icon-scale when its drawings need the room.
const props = withDefaults(
  defineProps<{ condition: WeatherCondition, pod: 'd' | 'n', size?: number }>(),
  { size: 16 },
)

const { theme } = storeToRefs(useThemeStore())
const part = computed(() => THEME_PARTS[theme.value]?.weatherIcon)
const fontSize = computed(() => `calc(${props.size}px * var(--weather-icon-scale, 1))`)
</script>

<template>
  <component :is="part" v-if="part" :condition="condition" :pod="pod" class="weather-icon" :style="{ fontSize }" />
  <AppIcon v-else :name="conditionIcon(condition, pod)" weather :style="{ fontSize }" />
</template>
