<script setup lang="ts">
// A title's poster, or a plain placeholder when TMDB has none or it can't
// load (the frame may be offline). Sized by the parent via width.
defineProps<{ src: string | null, title: string }>()
const failed = ref(false)
</script>

<template>
  <img v-if="src && !failed" class="seerr-poster" :src="src" :alt="`${title} poster`" loading="lazy" @error="failed = true">
  <span v-else class="seerr-poster seerr-poster--empty" aria-hidden="true">
    <AppIcon name="clapperboard-play" :size="20" />
  </span>
</template>

<style scoped>
.seerr-poster {
  flex-shrink: 0;
  aspect-ratio: 2 / 3;
  border-radius: var(--radius-sm);
  object-fit: cover;
  background: var(--ink-10);
}

.seerr-poster--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--ink-40);
}
</style>
