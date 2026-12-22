<script setup lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'

// Tap runs `action`. Long press emits `adjust` (e.g. open a brightness
// slider) when `adjustable` is set.
const props = defineProps<{
  name: string
  icon: SolarIconName
  active: boolean
  action: () => void | Promise<void>
  // Secondary line under the name, e.g. "45%"
  detail?: string
  adjustable?: boolean
  // Lights only, 0 (off) to 100. Themes draw it their own way: a bar along
  // the foot in HUD (--level, .light-control--light)
  level?: number
}>()

const emit = defineEmits<{ adjust: [] }>()

const press = useLongPress({
  onTap: () => props.action(),
  onLongPress: () => {
    if (props.adjustable) emit('adjust')
  },
})
</script>

<template>
  <button class="control-item-simple light-control" :class="{ 'light-control--on': active, 'light-control--light': level !== undefined }" :style="level === undefined ? undefined : { '--level': `${level}%` }" v-on="press">
    <AppIcon :name="icon" :size="34" :bold="active" class="light-control__icon" />
    <span class="light-control__text">
      <span class="light-control__name">{{ name }}</span>
      <span v-if="detail" class="light-control__detail">{{ detail }}</span>
    </span>
  </button>
</template>

<style scoped>
.light-control {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 0.9rem;
  cursor: pointer;
  transition: background 0.2s;
  text-align: left;
}

.light-control--on {
  background: var(--tile-on);
  border-color: var(--tile-on-edge);
}

.light-control__icon {
  color: var(--ink-40);
  transition: color 0.2s;

  .light-control--on & {
    color: var(--tile-on-icon);
  }
}

.light-control__text {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.light-control__name {
  font-size: var(--text-base);
  color: var(--ink-50);
  line-height: 1.2;

  .light-control--on & {
    color: var(--tile-on-text);
  }
}

.light-control__detail {
  font-size: var(--text-sm);
  color: var(--ink-40);
  font-variant-numeric: tabular-nums;

  .light-control--on & {
    color: var(--tile-on-detail);
  }
}
</style>
