<script setup lang="ts">
import type { WeatherCondition } from '~/stores/weather'

// The icon for an OpenWeather condition, by day or night
defineProps<{ condition: WeatherCondition, pod: 'd' | 'n', size?: number }>()
</script>

<template>
  <AppIcon :name="conditionIcon(condition, pod)" :size="size" weather />
</template>
