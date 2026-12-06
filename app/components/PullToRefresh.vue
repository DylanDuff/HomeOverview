<script setup lang="ts">
// Wraps a side panel page's content (a direct child of SidePager's
// scrolling page) so pulling it down from the top calls `refresh`. The
// gesture lives in usePullToRefresh. Docs: docs/side-panel.md#pull-to-refresh.
const props = defineProps<{ refresh: () => Promise<unknown> }>()

const root = ref<HTMLElement | null>(null)
const indicator = ref<HTMLElement | null>(null)
const { armed, refreshing } = usePullToRefresh(root, indicator, () => props.refresh())
</script>

<template>
  <div ref="root" class="pull-refresh">
    <div
      class="pull-refresh__mark"
      :class="{ 'pull-refresh__mark--armed': armed || refreshing }"
      role="status"
      :aria-label="refreshing ? 'Refreshing' : undefined"
    >
      <span ref="indicator" class="pull-refresh__icon" :class="{ 'pull-refresh__icon--spinning': refreshing }">
        <AppIcon name="refresh" :size="20" />
      </span>
    </div>
    <slot />
  </div>
</template>

<style scoped>
.pull-refresh {
  position: relative;
}

/* The content gets a layer only while it moves (usePullToRefresh) */
.pull-refresh--settling {
  transition: transform 0.3s cubic-bezier(0.2, 0.9, 0.3, 1);
}

/* Sits just above the content, out of view (the page clips it) until the
   content is pulled down far enough to reveal it */
.pull-refresh__mark {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 3rem;
  color: var(--ink-40);
  pointer-events: none;
  transition: color 0.15s;
}

.pull-refresh__mark--armed {
  color: var(--ink-100);
}

.pull-refresh__icon {
  display: flex;
  opacity: 0;
}

.pull-refresh--moving .pull-refresh__icon {
  will-change: transform, opacity;
}

.pull-refresh__icon--spinning {
  opacity: 1;
  animation: pull-refresh-spin 0.8s linear infinite;
}

@keyframes pull-refresh-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
