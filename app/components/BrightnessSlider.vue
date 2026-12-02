<script setup lang="ts">
// iOS Control Centre-style brightness pill. Drags are relative: the value
// moves with the finger from wherever the drag started, rather than jumping
// to the touch point. Emits `change` while dragging (throttled, so the real
// light follows along) and once more on release with the final value.
// `fill` is the light's current colour; the default slot sits under the
// pill (colour swatches).
import { isLightRgb, rgbCss, type Rgb } from '~/utils/lightColor'

const props = defineProps<{ name: string, value: number, fill?: Rgb | null }>()
const emit = defineEmits<{ change: [percent: number], close: [] }>()

const SEND_INTERVAL_MS = 200
// Fill percentage at which the fill reaches up past the icon
const ICON_COVERED_AT = 20

const pill = ref<HTMLElement | null>(null)
const local = ref(props.value)
const dragging = ref(false)
let drag: { startY: number, startValue: number } | null = null
let lastSent = 0
let pendingSend: ReturnType<typeof setTimeout> | null = null

const fillStyle = computed(() => ({
  height: `${local.value}%`,
  ...(props.fill ? { background: rgbCss(props.fill) } : {}),
}))
// Dark icon once a light fill sits behind it; a dark fill keeps the light one
const iconOnFill = computed(() => local.value >= ICON_COVERED_AT && (!props.fill || isLightRgb(props.fill)))

function send(percent: number) {
  if (pendingSend) clearTimeout(pendingSend)
  pendingSend = null
  lastSent = Date.now()
  emit('change', percent)
}

function sendThrottled(percent: number) {
  const wait = SEND_INTERVAL_MS - (Date.now() - lastSent)
  if (wait <= 0) return send(percent)
  if (pendingSend) clearTimeout(pendingSend)
  pendingSend = setTimeout(() => send(local.value), wait)
}

function onPointerdown(event: PointerEvent) {
  pill.value?.setPointerCapture(event.pointerId)
  drag = { startY: event.clientY, startValue: local.value }
  dragging.value = true
}

function onPointermove(event: PointerEvent) {
  if (!drag || !pill.value) return
  const height = pill.value.clientHeight
  const next = Math.round(Math.min(100, Math.max(0, drag.startValue + ((drag.startY - event.clientY) / height) * 100)))
  if (next === local.value) return
  local.value = next
  sendThrottled(next)
}

function onPointerup() {
  if (!drag) return
  drag = null
  dragging.value = false
  send(local.value)
}

onBeforeUnmount(() => {
  if (pendingSend) clearTimeout(pendingSend)
})
</script>

<template>
  <ControlOverlay :name="name" :value="local === 0 ? 'Off' : `${local}%`" @close="emit('close')">
    <div class="brightness__body">
      <div
        ref="pill"
        class="brightness__pill"
        role="slider"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="local"
        :aria-label="`${name} brightness`"
        @pointerdown="onPointerdown"
        @pointermove="onPointermove"
        @pointerup="onPointerup"
        @pointercancel="onPointerup"
      >
        <div class="brightness__fill" :class="{ 'brightness__fill--dragging': dragging }" :style="fillStyle" />
        <AppIcon
          name="lightbulb"
          :size="34"
          :bold="local > 0"
          class="brightness__icon"
          :class="{ 'brightness__icon--on-fill': iconOnFill }"
        />
      </div>
      <slot />
    </div>
  </ControlOverlay>
</template>

<style scoped>
/* Swatches (slot) sit beside the pill: the frame is landscape */
.brightness__body {
  display: flex;
  align-items: center;
  gap: 2rem;
}

.brightness__pill {
  position: relative;
  width: 7.5rem;
  height: min(22rem, 58vh);
  border-radius: 2rem;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid var(--white-trans-10);
  /* The page must not scroll or zoom while dragging */
  touch-action: none;
  cursor: ns-resize;
}

.brightness__fill {
  position: absolute;
  inset: auto 0 0;
  background: rgb(255, 238, 205);
  /* Eases on open and on external changes; follows the finger 1:1 when dragging */
  transition: height 0.2s ease-out;
}

.brightness__fill--dragging {
  transition: none;
}

.brightness__icon {
  position: absolute;
  bottom: 1.25rem;
  left: 50%;
  transform: translateX(-50%);
  color: var(--white-trans-60);
  transition: color 0.15s;
  pointer-events: none;
}

/* Dark once the warm fill sits behind it */
.brightness__icon--on-fill {
  color: rgba(40, 30, 10, 0.75);
}
</style>
