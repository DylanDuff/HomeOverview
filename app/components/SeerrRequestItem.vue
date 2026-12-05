<script setup lang="ts">
import type { SeerrRequest } from '#shared/types/seerr'

// One pending Seerr request in the Media page's Requests section: poster, title, who asked,
// and Approve / Decline right there. Decline takes a second tap (it can't
// be undone from here). Long press opens SeerrRequestActions (the parent
// binds the handlers on this root).
const props = defineProps<{ request: SeerrRequest }>()

const { now } = useDateTime()
const { busy, error, decide } = useSeerrDecision(() => props.request)

const DECLINE_ARMED_MS = 3000
const declineArmed = ref(false)
let disarmTimer: ReturnType<typeof setTimeout> | null = null

function decline() {
  if (disarmTimer) clearTimeout(disarmTimer)
  if (declineArmed.value) {
    declineArmed.value = false
    decide('decline')
    return
  }
  declineArmed.value = true
  disarmTimer = setTimeout(() => { declineArmed.value = false }, DECLINE_ARMED_MS)
}

onBeforeUnmount(() => { if (disarmTimer) clearTimeout(disarmTimer) })
</script>

<template>
  <li class="request-item">
    <MediaPoster class="request-item__poster" :src="request.posterUrl" :title="request.title" />
    <div class="request-item__body">
      <span class="request-item__title">
        {{ request.title }}<span v-if="request.year" class="request-item__year">{{ request.year }}</span>
      </span>
      <span class="request-item__meta">{{ requestKind(request) }}</span>
      <span class="request-item__meta">{{ request.requestedBy }} · {{ timeAgo(request.requestedAt, now) }}</span>
      <!-- Pressing a button mustn't start the row's long press -->
      <div class="request-item__actions" @pointerdown.stop>
        <button class="request-item__button request-item__button--approve" :disabled="busy" @click="decide('approve')">
          <AppIcon name="check-circle" :size="18" />
          Approve
        </button>
        <button
          class="request-item__button"
          :class="{ 'request-item__button--armed': declineArmed }"
          :disabled="busy"
          :aria-label="declineArmed ? `Tap again to decline ${request.title}` : `Decline ${request.title}`"
          @click="decline"
        >
          <AppIcon name="close-circle" :size="18" />
          {{ declineArmed ? 'Decline?' : 'Decline' }}
        </button>
      </div>
      <p v-if="error" class="request-item__error">{{ error }}</p>
    </div>
  </li>
</template>

<style scoped>
.request-item {
  /* Long press is ours; no text selection or callout */
  -webkit-touch-callout: none;
  user-select: none;
  display: flex;
  gap: 0.65rem;
  padding: 0.55rem;
  border-radius: var(--radius-sm);
  background: rgba(var(--ink-rgb), 0.05);
}

.request-item__poster {
  width: 3.5rem;
  align-self: flex-start;
}

.request-item__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
}

.request-item__title {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--ink-90);
  line-height: 1.3;
}

.request-item__year {
  margin-left: 0.3em;
  font-weight: 400;
  color: var(--ink-50);
}

.request-item__meta {
  font-size: 0.7rem;
  color: var(--ink-50);
  line-height: 1.3;
}

.request-item__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.4rem;
}

.request-item__button {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  min-width: 0;
  height: 2.25rem;
  padding: 0 0.6rem;
  border: none;
  border-radius: var(--radius-pill);
  background: var(--ink-10);
  font: inherit;
  font-size: var(--text-xs);
  color: var(--ink-80);
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;

  &:disabled {
    cursor: default;
    opacity: 0.5;
  }
}

.request-item__button--approve {
  background: var(--selected);
  color: var(--on-selected);
}

.request-item__button--armed {
  background: rgba(var(--danger-rgb), 0.18);
  color: var(--danger);
}

.request-item__error {
  margin-top: 0.3rem;
  font-size: var(--text-xs);
  color: var(--danger);
}
</style>
