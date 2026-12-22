<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// The Christmas theme's decorations, their `decor` part (utils/themeParts.ts), only while that
// theme is on: a garland of bulbs along the top edge and a snowdrift along
// the bottom. Fixed behind the page (z-index -1, like the snow on body's
// pseudo-elements) and never in the way of a tap. Every layer is a small
// SVG tile painted once; the bulbs twinkle by fading two glow layers in
// turn (opacity only, so the compositor does it without repainting). Their
// play state is --ambient-motion: paused on the frame by default, in Fast
// mode and under reduced motion, where the bulbs stay lit. docs/themes.md.
defineProps<ThemePartProps>()

// The drift only under the dashboard: Settings' cards scroll to the very
// bottom, where cream text on snow would be hard to read
const onDashboard = computed(() => useRoute().path === '/')
</script>

<template>
  <div class="christmas-decor" aria-hidden="true">
    <div class="christmas-decor__garland" />
    <div class="christmas-decor__garland christmas-decor__glow christmas-decor__glow--a" />
    <div class="christmas-decor__garland christmas-decor__glow christmas-decor__glow--b" />
    <div v-if="onDashboard" class="christmas-decor__drift" />
  </div>
</template>

<style scoped>
.christmas-decor > div {
  position: fixed;
  z-index: -1;
  left: 0;
  right: 0;
  pointer-events: none;
  background-repeat: repeat-x;
}

.christmas-decor__garland {
  top: 0;
  height: 34px;
  background-image: url("~/assets/textures/garland.svg");
}

.christmas-decor__glow {
  will-change: opacity;
  animation: christmas-twinkle 2.6s ease-in-out infinite alternate;
  animation-play-state: var(--ambient-motion);
}
.christmas-decor__glow--a {
  background-image: url("~/assets/textures/garland-glow-a.svg");
}
.christmas-decor__glow--b {
  background-image: url("~/assets/textures/garland-glow-b.svg");
  animation-delay: -1.3s;
}

.christmas-decor__drift {
  bottom: 0;
  height: 36px;
  background-image: url("~/assets/textures/snowdrift.svg");
  background-size: 360px 36px;
  background-position: 0 100%;
  opacity: 0.9;
}

@keyframes christmas-twinkle {
  from {
    opacity: 1;
  }
  to {
    opacity: 0.15;
  }
}
</style>
