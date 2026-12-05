<script setup lang="ts">
import type { UnsplashPhoto } from '#shared/types/backdrop'

// Search Unsplash (through the server, which holds the key) and tap a
// photo to pick it. Landscape results only, 24 a page.
defineProps<{
  selected: string | null
  disabled: boolean
}>()
const emit = defineEmits<{ pick: [id: string] }>()

const query = ref('')
const results = ref<UnsplashPhoto[]>([])
const page = ref(1)
const searching = ref(false)
const error = ref<string | null>(null)

async function search(nextPage = 1) {
  if (!query.value.trim()) return
  searching.value = true
  error.value = null
  try {
    const found = await $fetch<UnsplashPhoto[]>('/api/backdrop/search', { query: { q: query.value, page: nextPage } })
    results.value = nextPage === 1 ? found : [...results.value, ...found]
    page.value = nextPage
    if (!results.value.length) error.value = 'No photos found. Try another word.'
  }
  catch (failure) {
    error.value = (failure as { data?: { message?: string } }).data?.message ?? 'Couldn\'t search Unsplash.'
  }
  finally {
    searching.value = false
  }
}
</script>

<template>
  <form class="unsplash-picker__search" @submit.prevent="search()">
    <SettingsInput v-model="query" type="search" placeholder="e.g. coastline" aria-label="Search Unsplash" />
    <SettingsButton type="submit" :icon="searching ? 'refresh' : 'magnifier'" :spin="searching" strong :disabled="searching || !query.trim()">
      Search
    </SettingsButton>
  </form>
  <div v-if="results.length" class="unsplash-picker__grid">
    <button
      v-for="photo in results"
      :key="photo.id"
      type="button"
      class="unsplash-picker__photo"
      :class="{ 'unsplash-picker__photo--selected': photo.id === selected }"
      :style="{ backgroundColor: photo.color ?? undefined }"
      :disabled="disabled"
      :aria-label="`${photo.alt ?? 'Photo'} by ${photo.author}`"
      :aria-pressed="photo.id === selected"
      @click="emit('pick', photo.id)"
    >
      <img :src="photo.thumb" alt="" loading="lazy">
      <span class="unsplash-picker__author">{{ photo.author }}</span>
    </button>
  </div>
  <SettingsButton v-if="results.length && results.length % 24 === 0" type="button" :disabled="searching" @click="search(page + 1)">
    More photos
  </SettingsButton>
  <p v-if="error" class="unsplash-picker__error">{{ error }}</p>
</template>

<style scoped>
.unsplash-picker__search {
  display: flex;
  gap: 0.6rem;
}

.unsplash-picker__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
  gap: 0.5rem;
}

.unsplash-picker__photo {
  position: relative;
  aspect-ratio: 3 / 2;
  padding: 0;
  border: none;
  border-radius: var(--radius-lg);
  overflow: hidden;
  cursor: pointer;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.unsplash-picker__photo--selected {
  outline: 3px solid var(--ink-100);
  outline-offset: 2px;
}

.unsplash-picker__author {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 0.6rem 0.5rem 0.3rem;
  font-size: var(--text-xs);
  color: var(--ink-100);
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: linear-gradient(transparent, rgba(var(--inverse-rgb), 0.7));
}

.unsplash-picker__error {
  font-size: var(--text-sm);
  color: var(--ink-60);
}
</style>
