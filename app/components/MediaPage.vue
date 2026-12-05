<script setup lang="ts">
// The side panel's Media page: Seerr requests waiting for approval (the
// only thing to act on, so first), then Sonarr / Radarr downloads, what's
// coming this week and what was added lately. Each part only shows when
// its server is set up; the page itself is hidden until one is
// (PAGE_REQUIREMENTS). Docs: docs/arr.md, docs/seerr.md.
const arr = useArrStore()
const { data: feed, configured, errors, pending } = storeToRefs(arr)
const { now } = useDateTime()
</script>

<template>
  <div class="media-page">
    <SeerrRequests />

    <template v-if="pending">
      <MediaSection title="Downloading" loading />
    </template>

    <template v-else-if="feed && configured">
      <MediaNote v-for="message in errors" :key="message" error>{{ message }}</MediaNote>

      <MediaSection title="Downloading" :count="feed.downloads.length">
        <ul v-if="feed.downloads.length">
          <ArrItem
            v-for="item in feed.downloads"
            :key="item.key"
            :item="item"
            :meta="downloadMeta(item, now)"
            :error="item.state === 'warning' || item.state === 'failed'"
            :progress="hasProgress(item) ? item.progress : undefined"
          />
        </ul>
        <MediaNote v-else>Nothing downloading.</MediaNote>
      </MediaSection>

      <MediaSection title="Coming up">
        <ul v-if="feed.upcoming.length">
          <ArrItem v-for="item in feed.upcoming" :key="item.key" :item="item" :meta="upcomingMeta(item)" />
        </ul>
        <MediaNote v-else>Nothing due this week.</MediaNote>
      </MediaSection>

      <MediaSection v-if="feed.recent.length" title="Recently added">
        <ul>
          <ArrItem v-for="item in feed.recent" :key="item.key" :item="item" :meta="`Added ${timeAgo(item.date, now)}`" />
        </ul>
      </MediaSection>
    </template>
  </div>
</template>


<style scoped>
.media-page {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}
</style>
