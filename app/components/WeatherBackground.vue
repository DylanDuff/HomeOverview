<script setup lang="ts">
import type { GradientColors } from '~/composables/useTimeGradient'

const props = defineProps<{ colors: GradientColors }>()

const gradient = computed(() => {
  const { top, mid, bottom } = props.colors
  return `linear-gradient(to bottom, ${top}, ${mid}, ${bottom})`
})
</script>

<template>
  <div class="bg" :style="{ background: gradient }" />
</template>

<style scoped>
.bg {
  position: fixed;
  inset: 0;
  z-index: -10;
}
</style>
