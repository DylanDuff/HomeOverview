<script setup lang="ts">
import type { ArrTitle } from '#shared/types/arr'

// A Sonarr / Radarr row on the Media page: poster, title, the episode or
// year, then one line of status. `progress` (0 to 1) adds a bar.
defineProps<{ item: ArrTitle, meta: string, error?: boolean, progress?: number }>()
</script>

<template>
  <li class="arr-item">
    <MediaPoster class="arr-item__poster" :src="item.posterUrl" :title="item.title" />
    <div class="arr-item__body">
      <span class="arr-item__title">{{ item.title }}</span>
      <span v-if="item.detail" class="arr-item__detail">{{ item.detail }}</span>
      <span class="arr-item__meta" :class="{ 'arr-item__meta--error': error }">{{ meta }}</span>
      <span v-if="progress !== undefined" class="arr-item__bar" role="progressbar" :aria-valuenow="Math.round(progress * 100)" aria-valuemin="0" aria-valuemax="100">
        <span class="arr-item__fill" :style="{ transform: `scaleX(${progress})` }" />
      </span>
    </div>
  </li>
</template>

<style scoped>
.arr-item {
  display: flex;
  gap: 0.65rem;
  padding: 0.5rem;
  border-radius: var(--radius-sm);
  background: rgba(var(--ink-rgb), 0.05);
}

.arr-item__poster {
  width: 2.75rem;
  align-self: flex-start;
}

.arr-item__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: 0.15rem;
  min-width: 0;
}

.arr-item__title {
  overflow: hidden;
  font-size: var(--text-sm);
  font-weight: 500;
  line-height: 1.3;
  color: var(--ink-90);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.arr-item__detail,
.arr-item__meta {
  overflow: hidden;
  font-size: 0.7rem;
  line-height: 1.3;
  color: var(--ink-50);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.arr-item__meta--error {
  white-space: normal;
  color: var(--danger);
}

.arr-item__bar {
  overflow: hidden;
  height: 0.25rem;
  margin-top: 0.3rem;
  border-radius: var(--radius-pill);
  background: var(--ink-10);
}

.arr-item__fill {
  display: block;
  height: 100%;
  background: var(--ink-60);
  transform-origin: left;
  transition: transform 0.6s ease;
}
</style>
