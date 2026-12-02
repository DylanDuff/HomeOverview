<script setup lang="ts">
import type { Device } from '#shared/types/home'

// Climate overlay: target temperature steps and HVAC mode. Temperature
// changes are batched (SEND_DELAY_MS after the last tap, or on close) so a
// run of taps is one command; IR-driven units act on every command.
const props = defineProps<{ device: Device }>()
const emit = defineEmits<{ temperature: [value: number], mode: [mode: string], close: [] }>()

const SEND_DELAY_MS = 700

const climate = computed(() => props.device.climate!)
const target = ref(climate.value.target ?? climate.value.min)
let pendingSend: ReturnType<typeof setTimeout> | null = null

// Mirror HA's value when nothing local is waiting to be sent
watch(() => props.device.climate?.target, (value) => {
  if (!pendingSend && value != null) target.value = value
})

function flush() {
  if (!pendingSend) return
  clearTimeout(pendingSend)
  pendingSend = null
  emit('temperature', target.value)
}

function step(direction: 1 | -1) {
  const { min, max, step: size } = climate.value
  target.value = Math.min(max, Math.max(min, Math.round((target.value + direction * size) / size) * size))
  if (pendingSend) clearTimeout(pendingSend)
  pendingSend = setTimeout(flush, SEND_DELAY_MS)
}

function close() {
  flush()
  emit('close')
}

onBeforeUnmount(flush)

const mode = computed({
  get: () => props.device.state,
  set: (next: string) => emit('mode', next),
})
const modeOptions = computed(() => climate.value.modes.map(value => ({ value, label: hvacModeLabel(value) })))
const currentLine = computed(() => (climate.value.current === null ? '' : `${formatTemperature(climate.value.current)} inside`))
</script>

<template>
  <ControlOverlay :name="device.name" :value="formatTemperature(target)" @close="close">
    <div class="climate">
      <div class="climate__stepper">
        <button class="climate__step" aria-label="Cooler" :disabled="target <= climate.min" @click="step(-1)">
          <AppIcon name="minus" :size="30" />
        </button>
        <span class="climate__current">{{ currentLine }}</span>
        <button class="climate__step" aria-label="Warmer" :disabled="target >= climate.max" @click="step(1)">
          <AppIcon name="add" :size="30" />
        </button>
      </div>
      <SegmentedControl v-if="modeOptions.length" v-model="mode" :options="modeOptions" :label="`${device.name} mode`" />
    </div>
  </ControlOverlay>
</template>

<style scoped>
.climate {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 1.5rem;
  width: min(26rem, 80vw);
}

.climate__stepper {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.climate__step {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 5rem;
  height: 5rem;
  border: 1px solid var(--white-trans-10);
  border-radius: 50%;
  background: var(--white-trans-10);
  color: var(--white-trans-90);
  cursor: pointer;

  &:active {
    background: var(--white-trans-20);
  }

  &:disabled {
    cursor: default;
    color: var(--white-trans-30);
  }
}

.climate__current {
  font-size: var(--text-base);
  color: var(--white-trans-60);
  font-variant-numeric: tabular-nums;
}
</style>
