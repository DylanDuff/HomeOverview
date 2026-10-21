<script setup lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'

defineProps<{
  name: string
  icon: SolarIconName
  active: boolean
  action: () => void | Promise<void>
}>()
</script>

<template>
  <button class="control-item-simple light-control" :class="{ 'light-control--on': active }" @click="action">
    <AppIcon :name="icon" :size="22" :bold="active" class="light-control__icon" />
    <span class="light-control__name">{{ name }}</span>
  </button>
</template>

<style scoped>
.light-control {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 0.75rem;
  cursor: pointer;
  transition: background 0.2s;
  text-align: left;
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

.light-control__name {
  font-size: var(--text-xs);
  color: var(--white-trans-50);
  line-height: 1.2;

  .light-control--on & {
    color: var(--white-trans-80);
  }
}
</style>
