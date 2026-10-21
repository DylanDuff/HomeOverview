<script setup lang="ts">
import { computeGradient, type GradientAnchor } from '~/composables/useTimeGradient'

interface StarSettings { opacityMult: number; twinkleSpeed: number; sizeScale: number }
interface CloudSettings { opacity: number; coverage: number; speed: number; scale: number; altoOpacity: number; stratusOpacity: number; sunOpacity: number }
interface SunSettings { size: number; glow: number; rays: number; halo: number; flare: number }
interface MoonSettings { phase: number; opacity: number }

const props = defineProps<{
  hour: number
  anchors: GradientAnchor[]
  starSettings: StarSettings
  cloudSettings: CloudSettings
  sunSettings: SunSettings
  moonSettings: MoonSettings
}>()

// One canvas/context for every WebGL layer below; they register themselves
const skyCanvas = ref<HTMLCanvasElement | null>(null)
useSkyRenderer(skyCanvas)

// Clouds are parked while their look is reworked; flip to re-enable.
// Weather presets still drive cloudSettings (incl. sunOpacity) meanwhile.
const CLOUDS_ENABLED = false

// Shared by the CSS sky and the cloud shader, which uses it as ambient light
const skyColors = computed(() => computeGradient(props.hour, props.anchors))
</script>

<template>
  <WeatherBackground :colors="skyColors" />
  <canvas ref="skyCanvas" class="sky-canvas" />
  <StarField
    :hour="props.hour"
    :opacity-mult="props.starSettings.opacityMult"
    :twinkle-speed="props.starSettings.twinkleSpeed"
    :size-scale="props.starSettings.sizeScale"
  />
  <MoonLayer :hour="props.hour" :opacity="props.moonSettings.opacity" :phase="props.moonSettings.phase" />
  <CloudLayer
    v-if="CLOUDS_ENABLED"
    :hour="props.hour"
    :opacity="props.cloudSettings.opacity"
    :coverage="props.cloudSettings.coverage"
    :speed="props.cloudSettings.speed"
    :scale="props.cloudSettings.scale"
    :alto-opacity="props.cloudSettings.altoOpacity"
    :stratus-opacity="props.cloudSettings.stratusOpacity"
    :sky-colors="skyColors"
  />
  <SunFlare
    :hour="props.hour"
    :opacity="props.cloudSettings.sunOpacity"
    :size="props.sunSettings.size"
    :glow="props.sunSettings.glow"
    :rays="props.sunSettings.rays"
    :halo="props.sunSettings.halo"
    :flare="props.sunSettings.flare"
  />
</template>

<style scoped>
/* Above the CSS gradient (z -10), below all content */
.sky-canvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: -9;
  pointer-events: none;
}
</style>
