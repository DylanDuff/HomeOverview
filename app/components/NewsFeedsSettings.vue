<script setup lang="ts">
import type { FeedSource } from '#shared/types/news'

// Settings sheet section: the household's shared news feeds. Saving checks
// each feed on the server (public URL, parses as RSS/Atom), then every open
// dashboard reloads News via the live stream.
// Not awaited: this mounts when the sheet opens, long after first render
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
  <section class="feeds">
    <span class="feeds__label">News feeds</span>

    <ul class="feeds__list">
      <li v-for="feed in feeds" :key="feed.url" class="feeds__item">
        <span class="feeds__text">
          <span class="feeds__name">{{ feed.label }}</span>
          <span class="feeds__host">{{ hostOf(feed.url) }}</span>
        </span>
        <button class="feeds__remove" :disabled="saving" :aria-label="`Remove ${feed.label}`" @click="remove(feed.url)">
          <AppIcon name="close" :size="18" />
        </button>
      </li>
    </ul>

    <!-- novalidate: the browser would block scheme-less URLs; add() normalises them -->
    <form class="feeds__add" novalidate @submit.prevent="add">
      <input v-model="newUrl" class="feeds__input" type="url" inputmode="url" placeholder="Feed URL" aria-label="Feed URL">
      <input v-model="newLabel" class="feeds__input" type="text" placeholder="Name (optional)" aria-label="Feed name">
      <button class="feeds__submit" type="submit" :disabled="saving || !newUrl.trim()">
        {{ saving ? 'Checking…' : 'Add feed' }}
      </button>
    </form>
    <p v-if="error" class="feeds__error">{{ error }}</p>
  </section>
</template>

<style scoped>
.feeds {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.feeds__label {
  font-size: var(--text-sm);
  letter-spacing: 0.3px;
  color: var(--white-trans-60);
}

.feeds__list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.feeds__item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.4rem 0;
  border-top: 1px solid var(--white-trans-10);

  &:first-child {
    border-top: none;
  }
}

.feeds__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.feeds__name {
  font-size: var(--text-base);
  color: var(--white-trans-90);
}

.feeds__host {
  font-size: var(--text-sm);
  color: var(--white-trans-50);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.feeds__remove {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border: none;
  border-radius: 50%;
  background: var(--white-trans-10);
  color: var(--white-trans-70);
  cursor: pointer;
}

.feeds__add {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}

.feeds__input {
  grid-column: span 2;
  height: 2.75rem;
  padding: 0 0.9rem;
  border: none;
  border-radius: var(--radius-lg);
  background: var(--white-trans-10);
  font: inherit;
  font-size: var(--text-base);
  color: white;

  &::placeholder {
    color: var(--white-trans-40);
  }
}

.feeds__submit {
  grid-column: span 2;
  height: 2.75rem;
  border: none;
  border-radius: 999px;
  background: var(--white-trans-20);
  font: inherit;
  font-size: var(--text-base);
  color: white;
  cursor: pointer;

  &:disabled {
    cursor: default;
    color: var(--white-trans-50);
  }
}

.feeds__error {
  font-size: var(--text-sm);
  color: rgb(255, 150, 130);
}
</style>
