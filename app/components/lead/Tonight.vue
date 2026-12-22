<script setup lang="ts">
// Weekday evening: the newest thing in the library (Sonarr / Radarr) and
// the TV, so what to watch is one glance and one tap away. Hidden when
// neither is set up.
const { data: arr } = storeToRefs(useArrStore())
const { isAvailable } = storeToRefs(useMediaPlayerStore())
const { now } = useDateTime()

const newest = computed(() => arr.value?.recent[0] ?? null)
const alsoNew = computed(() => arr.value?.recent.slice(1, 3).map(item => item.title).join(' · ') ?? '')
</script>

<template>
  <LeadCard v-if="newest || isAvailable" label="Tonight" icon="tv">
    <div v-if="newest" class="tonight__pick">
      <MediaPoster class="tonight__poster" :src="newest.posterUrl" :title="newest.title" />
      <div class="tonight__text">
        <span class="tonight__title">{{ newest.title }}</span>
        <span class="tonight__meta">{{ [newest.detail, `added ${timeAgo(newest.date, now)}`].filter(Boolean).join(' · ') }}</span>
        <LeadTvButton />
      </div>
    </div>
    <LeadTvButton v-else />
    <p v-if="alsoNew" class="tonight__meta">Also new: {{ alsoNew }}</p>
  </LeadCard>
</template>

<style scoped>
.tonight__pick {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.tonight__poster {
  width: 5.5rem;
}

.tonight__text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.4rem;
  min-width: 0;
}

.tonight__title {
  font-size: var(--text-2xl);
  font-weight: 600;
  line-height: 1.15;
}

.tonight__meta {
  font-size: var(--text-sm);
  color: var(--ink-70);
}
</style>
