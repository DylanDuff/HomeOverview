<script setup lang="ts">
import type { SeerrRequest } from '#shared/types/seerr'

// The Media page's Requests section: media requests waiting on Seerr
// (Settings > Media). Approve or decline on each row; long press a row for
// its synopsis and the same choices (SeerrRequestActions). Docs: docs/seerr.md.
const { data: feed, requests, pending, error } = storeToRefs(useSeerrStore())

// Keyed by id so the menu closes if the request leaves the list (approved
// on another screen, or in Seerr itself)
const actionsId = ref<number | null>(null)
const actionsFor = computed(() => requests.value.find(item => item.id === actionsId.value))

// One handler set per request, kept across re-renders (a live update or the
// clock ticking mid-press mustn't lose the press)
const presses = new Map<number, ReturnType<typeof useLongPress>>()
function itemPress(item: SeerrRequest) {
  let press = presses.get(item.id)
  if (!press) {
    press = useLongPress({ onTap: () => {}, onLongPress: () => { actionsId.value = item.id } })
    presses.set(item.id, press)
  }
  return press
}
</script>

<template>
  <!-- A Media page section; left out while there's nothing waiting (or
       Seerr isn't set up), unless Seerr can't be read -->
  <MediaSection v-if="pending || error || feed?.error || requests.length" title="Requests" :count="requests.length" :loading="pending">
    <MediaNote v-if="error || !feed" error>Failed to load requests.</MediaNote>
    <template v-else>
      <MediaNote v-if="feed.error" error>{{ feed.error }}</MediaNote>
      <ul v-if="requests.length">
        <SeerrRequestItem v-for="item in requests" :key="item.id" :request="item" v-on="itemPress(item)" />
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

