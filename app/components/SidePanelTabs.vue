<script lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'

export interface SidePanelTab<K extends string> {
  key: K
  label: string
  icon: SolarIconName
}
</script>

<script setup lang="ts" generic="Key extends string">
defineProps<{ tabs: SidePanelTab<Key>[] }>()
const active = defineModel<Key>({ required: true })
</script>

<template>
  <nav class="side-panel-tabs" role="tablist">
    <button
      v-for="tab in tabs"
      :key="tab.key"
      class="side-panel-tabs__button"
      :class="{ 'side-panel-tabs__button--active': active === tab.key }"
      role="tab"
      :aria-selected="active === tab.key"
      @click="active = tab.key"
    >
      <AppIcon :name="tab.icon" :size="20" :bold="active === tab.key" />
      <span>{{ tab.label }}</span>
    </button>
  </nav>
</template>

<style scoped>
.side-panel-tabs {
  display: grid;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  gap: 0.35rem;
  padding: 0.35rem;
  border-radius: 999px;
  /* Tint instead of backdrop-filter, as on the sidebar (see main.css) */
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid var(--white-trans-10);
}

/* 3rem tall: comfortable touch target on the wall display */
.side-panel-tabs__button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  height: 3rem;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--white-trans-60);
  font-family: var(--font-figtree);
  font-size: var(--text-sm);
  cursor: pointer;
  transition: background 0.2s, color 0.2s, transform 0.1s;

  &:active {
    transform: scale(0.96);
  }
}

.side-panel-tabs__button--active {
  background: var(--white-trans-20);
  color: white;
}
</style>
