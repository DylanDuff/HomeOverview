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

// Shared by the CSS sky and the cloud shader, which uses it as ambient light
const skyColors = computed(() => computeGradient(props.hour, props.anchors))

// One canvas/context for every WebGL layer. Order (back to front) is set by
// each layer's `order`, not by call order.
const skyCanvas = ref<HTMLCanvasElement | null>(null)
const sky = useSkyRenderer(skyCanvas)

// Clouds can be parked while their look is reworked; flip to disable.
// Weather presets still drive cloudSettings (incl. sunOpacity) meanwhile.
const CLOUDS_ENABLED = true

useStarLayer(sky, () => ({ hour: props.hour, ...props.starSettings }))
useMoonLayer(sky, () => ({ hour: props.hour, ...props.moonSettings }))
if (CLOUDS_ENABLED) {
  useCloudLayer(sky, () => ({ hour: props.hour, ...props.cloudSettings, skyColors: skyColors.value }))
}
useSunLayer(sky, () => ({ hour: props.hour, opacity: props.cloudSettings.sunOpacity, ...props.sunSettings }))
</script>

<template>
  <WeatherBackground :colors="skyColors" />
  <canvas ref="skyCanvas" class="sky-canvas" />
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
