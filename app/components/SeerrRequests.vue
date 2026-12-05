<script setup lang="ts">
import type { SeerrRequest } from '#shared/types/seerr'

// The side panel's Requests page: media requests waiting on Seerr
// (Settings > Seerr). Approve or decline on each row; long press a row for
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
  <div class="overview-pane_group">
    <template v-if="pending">
      <div class="request-list">
        <div v-for="n in 3" :key="n" class="request-skeleton" />
      </div>
    </template>

    <p v-else-if="error || !feed" class="status-msg">Failed to load requests.</p>

    <p v-else-if="!feed.configured" class="status-msg">Add your Seerr server in Settings to approve requests here.</p>

    <template v-else>
      <p v-if="feed.error" class="status-msg status-msg--error">{{ feed.error }}</p>
      <ul v-if="requests.length" class="request-list">
        <SeerrRequestItem v-for="item in requests" :key="item.id" :request="item" v-on="itemPress(item)" />
      </ul>
      <p v-else-if="!feed.error" class="status-msg">No requests waiting.</p>
    </template>
  </div>

  <!-- Teleported so the overlay isn't clipped by the side panel -->
  <Teleport to="body">
    <Transition name="control-overlay">
      <SeerrRequestActions v-if="actionsFor" :request="actionsFor" @close="actionsId = null" />
    </Transition>
  </Teleport>
</template>

<style scoped>
.status-msg {
  font-size: var(--text-base);
  opacity: 0.5;
}

.status-msg--error {
  margin-bottom: 0.6rem;
  font-size: var(--text-sm);
  color: var(--danger);
  opacity: 1;
}

.request-list {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  list-style: none;
  padding: 0;
  margin: 0;
}

.request-skeleton {
  height: 6.5rem;
  border-radius: var(--radius-sm);
  background: var(--ink-10);
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
</style>
