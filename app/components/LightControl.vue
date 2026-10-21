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
  <button class="control-item-simple light-control" :class="{ 'light-control--on': active }" v-on="press">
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
  /* Long press is ours; no text selection or callout */
  -webkit-touch-callout: none;
  user-select: none;
}

.light-control--on {
  background: rgba(255, 220, 120, 0.15);
  border-color: rgba(255, 220, 120, 0.15);
}

.light-control__icon {
  color: var(--white-trans-40);
  transition: color 0.2s;

  .light-control--on & {
    color: rgba(255, 220, 120, 0.9);
  }
}

.light-control__text {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.light-control__name {
  font-size: var(--text-base);
  color: var(--white-trans-50);
  line-height: 1.2;

  .light-control--on & {
    color: var(--white-trans-90);
  }
}

.light-control__detail {
  font-size: var(--text-sm);
  color: var(--white-trans-40);
  font-variant-numeric: tabular-nums;

  .light-control--on & {
    color: rgba(255, 220, 120, 0.8);
  }
}
</style>
