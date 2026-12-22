<script setup lang="ts">
// Weekend evening: the newest thing in the library fills the top, with the
// TV a tap away, and the rest of what's new under it. Shows nothing until
// Sonarr or Radarr has imported something (the page falls back).
const { data: arr } = storeToRefs(useArrStore())
const { now } = useDateTime()

const ALSO_NEW = 4
const pick = computed(() => arr.value?.recent[0] ?? null)
const alsoNew = computed(() => arr.value?.recent.slice(1, 1 + ALSO_NEW) ?? [])
</script>

<template>
  <section v-if="pick" class="feature" aria-label="Ready to watch">
    <div class="feature__hero">
      <div class="feature__text">
        <span class="feature__label">Ready to watch · added {{ timeAgo(pick.date, now) }}</span>
        <h2 class="feature__title">{{ pick.title }}</h2>
        <span v-if="pick.detail" class="feature__detail">{{ pick.detail }}</span>
        <LeadTvButton />
      </div>
      <MediaPoster class="feature__poster" :src="pick.posterUrl" :title="pick.title" />
    </div>

    <template v-if="alsoNew.length">
      <div class="divider-label"><AppIcon name="clapperboard-play" :size="13" />Also new</div>
      <ul class="feature__more">
        <li v-for="item in alsoNew" :key="item.key" class="feature__item">
          <MediaPoster class="feature__thumb" :src="item.posterUrl" :title="item.title" />
          <span class="feature__item-text">
            <span class="feature__item-title">{{ item.title }}</span>
            <span v-if="item.detail" class="feature__item-detail">{{ item.detail }}</span>
          </span>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.feature {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.feature__hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.5rem;
  padding: 1.75rem;
  border: 1px solid var(--glass-edge);
  border-radius: var(--radius-4xl);
  background: var(--glass);
  backdrop-filter: var(--glass-blur);
  box-shadow: var(--shadow-card);
  color: var(--ink-100);
}

.feature__text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
  min-width: 0;
}

.feature__label {
  font-size: var(--text-xs);
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: var(--ink-70);
}

.feature__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--text-5xl);
  line-height: 1.05;
}

.feature__detail {
  margin-bottom: 0.5rem;
  font-size: var(--text-lg);
  color: var(--ink-80);
}

.feature__poster {
  width: 9.5rem;
  border-radius: var(--radius-lg);
}

.feature__more {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.feature__item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
}

.feature__thumb {
  width: 3rem;
}

.feature__item-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.feature__item-title {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--ink-100);
}

.feature__item-detail {
  font-size: var(--text-sm);
  color: var(--ink-70);
}

@container (width < 36rem) {
  .feature__poster {
    width: 6rem;
  }

  .feature__title {
    font-size: var(--text-3xl);
  }
}
</style>
