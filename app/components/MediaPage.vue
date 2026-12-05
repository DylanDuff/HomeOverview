<script setup lang="ts">
// The side panel's Media page: Seerr requests waiting for approval (the
// only thing to act on, so first), then Sonarr / Radarr downloads, what's
// coming this week and what was added lately. Each section only shows
// while it has items (so never for a server that isn't set up); with
// nothing anywhere the page says so in one line. The page itself is hidden
// until a server is set up (PAGE_REQUIREMENTS). Docs: docs/arr.md,
// docs/seerr.md.
const { data: feed, configured, errors, pending, error } = storeToRefs(useArrStore())
const seerr = storeToRefs(useSeerrStore())
const { now } = useDateTime()

const lists = computed(() => feed.value && configured.value ? feed.value : undefined)

// Nothing to show and nothing wrong: every section is hidden
const quiet = computed(() => {
  const seerrQuiet = !seerr.pending.value && !seerr.error.value && !seerr.data.value?.error && !seerr.requests.value.length
  const arrQuiet = !pending.value && !error.value && !errors.value.length
    && !lists.value?.downloads.length && !lists.value?.upcoming.length && !lists.value?.recent.length
  return seerrQuiet && arrQuiet
})
</script>

<template>
  <div class="media-page">
    <SeerrRequests />

    <template v-if="pending">
      <MediaSection title="Downloading" loading />
    </template>

    <template v-else-if="lists">
      <MediaNote v-for="message in errors" :key="message" error>{{ message }}</MediaNote>

      <MediaSection v-if="lists.downloads.length" title="Downloading" :count="lists.downloads.length">
        <ul>
          <ArrItem
            v-for="item in lists.downloads"
            :key="item.key"
            :item="item"
            :meta="downloadMeta(item, now)"
            :error="item.state === 'warning' || item.state === 'failed'"
            :progress="hasProgress(item) ? item.progress : undefined"
          />
        </ul>
      </MediaSection>

      <MediaSection v-if="lists.upcoming.length" title="Coming up">
        <ul>
          <ArrItem v-for="item in lists.upcoming" :key="item.key" :item="item" :meta="upcomingMeta(item)" />
        </ul>
      </MediaSection>

      <MediaSection v-if="lists.recent.length" title="Recently added">
        <ul>
          <ArrItem v-for="item in lists.recent" :key="item.key" :item="item" :meta="`Added ${timeAgo(item.date, now)}`" />
        </ul>
      </MediaSection>
    </template>

    <MediaNote v-if="quiet">Nothing requested, downloading or due this week.</MediaNote>
  </div>
</template>


<style scoped>
.media-page {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}
</style>
