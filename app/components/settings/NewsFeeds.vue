<script setup lang="ts">
import type { FeedSource } from '#shared/types/news'

// Settings page section: the household's shared news feeds. Saving checks
// each feed on the server (public URL, parses as RSS/Atom), then every open
// dashboard reloads News via the live stream.
// Not awaited: the page renders while the list loads
const { data: feeds, refresh } = useFetch<FeedSource[]>('/api/feeds', { key: 'feeds' })

const newUrl = ref('')
const newLabel = ref('')
const saving = ref(false)
const error = ref<string | null>(null)

async function save(next: FeedSource[]) {
  saving.value = true
  error.value = null
  try {
    feeds.value = await $fetch<FeedSource[]>('/api/feeds', { method: 'PUT', body: next })
    return true
  }
  catch (failure) {
    error.value = (failure as { data?: { message?: string } }).data?.message ?? 'Couldn\'t save the feeds.'
    await refresh()
    return false
  }
  finally {
    saving.value = false
  }
}

async function add() {
  const typed = newUrl.value.trim()
  if (!typed) return
  // Accept "example.com/feed" as well as full URLs
  const url = typed.includes('://') ? typed : `https://${typed}`
  let label = newLabel.value.trim()
  try {
    label ||= hostOf(url)
  }
  catch {
    error.value = 'That doesn\'t look like a URL.'
    return
  }
  const added = await save([...(feeds.value ?? []), { url, label }])
  if (added) {
    newUrl.value = ''
    newLabel.value = ''
  }
}

function remove(url: string) {
  save((feeds.value ?? []).filter(feed => feed.url !== url))
}

function hostOf(url: string): string {
  return new URL(url).hostname.replace(/^www\./, '')
}
</script>

<template>
  <SettingsGroup title="Feeds" description="Shared by every screen in the house.">
    <ul class="news-feeds__list">
      <SettingsItem v-for="feed in feeds" :key="feed.url" :title="feed.label" :subtitle="hostOf(feed.url)">
        <SettingsIconButton icon="close" :label="`Remove ${feed.label}`" :disabled="saving" @click="remove(feed.url)" />
      </SettingsItem>
    </ul>
    <p v-if="feeds?.length === 0" class="news-feeds__hint">No feeds yet. News stays empty until you add one.</p>
  </SettingsGroup>

  <SettingsGroup title="Add a feed" description="Any public RSS or Atom feed. It's checked before it's saved.">
    <!-- novalidate: the browser would block scheme-less URLs; add() normalises them -->
    <form class="news-feeds__add" novalidate @submit.prevent="add">
      <input v-model="newUrl" class="news-feeds__input" type="url" inputmode="url" placeholder="Feed URL" aria-label="Feed URL">
      <input v-model="newLabel" class="news-feeds__input" type="text" placeholder="Name (optional)" aria-label="Feed name">
      <SettingsButton type="submit" icon="add" strong :disabled="saving || !newUrl.trim()">
        {{ saving ? 'Checking…' : 'Add feed' }}
      </SettingsButton>
    </form>
    <p v-if="error" class="news-feeds__error">{{ error }}</p>
  </SettingsGroup>
</template>

<style scoped>
.news-feeds__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.news-feeds__hint {
  padding: 1rem 0;
  font-size: var(--text-sm);
  color: var(--ink-50);
}

.news-feeds__add {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 1rem 0;
}

.news-feeds__input {
  height: 3rem;
  padding: 0 1rem;
  border: none;
  border-radius: var(--radius-lg);
  background: var(--ink-10);
  font: inherit;
  font-size: var(--text-base);
  color: var(--ink-100);

  &::placeholder {
    color: var(--ink-40);
  }
}

.news-feeds__error {
  padding-bottom: 1rem;
  font-size: var(--text-sm);
  color: var(--danger);
}
</style>
