<script setup lang="ts">
import type { SeerrRequest } from '#shared/types/seerr'

// The Media page's Requests section: media requests waiting on Seerr
// (Settings > Media). Approve or decline on each row; long press a row for
// its synopsis and the same choices (SeerrRequestActions). Docs: docs/seerr.md.
const { data: feed, requests, pending, error } = storeToRefs(useSeerrStore())

// Long press a row for its menu (keyed by id, see useLongPressMenu)
const { openKey: actionsId, press } = useLongPressMenu<SeerrRequest['id']>()
const actionsFor = computed(() => requests.value.find(item => item.id === actionsId.value))
</script>

<template>
  <!-- A Media page section; left out while there's nothing waiting (or
       Seerr isn't set up), unless Seerr can't be read -->
  <MediaSection v-if="pending || error || feed?.error || requests.length" title="Requests" :count="requests.length" :loading="pending">
    <MediaNote v-if="error || !feed" error>Failed to load requests.</MediaNote>
    <template v-else>
      <MediaNote v-if="feed.error" error>{{ feed.error }}</MediaNote>
      <ul v-if="requests.length">
        <SeerrRequestItem v-for="item in requests" :key="item.id" :request="item" v-on="press(item.id)" />
      </ul>
    </template>
  </MediaSection>

  <!-- Teleported so the overlay isn't clipped by the side panel -->
  <Teleport to="body">
    <Transition name="control-overlay">
      <SeerrRequestActions v-if="actionsFor" :request="actionsFor" @close="actionsId = null" />
    </Transition>
  </Teleport>
</template>

