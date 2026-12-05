<script setup lang="ts">
import type { SeerrRequest } from '#shared/types/seerr'

// Long-press menu for one Seerr request (SeerrRequests): the poster and
// synopsis to decide with, then Approve or Decline. Opening the menu is the
// deliberate step, so Decline needs no second tap here.
const props = defineProps<{ request: SeerrRequest }>()
const emit = defineEmits<{ close: [] }>()

const { now } = useDateTime()
const { busy, error, decide } = useSeerrDecision(() => props.request, () => emit('close'))
</script>

<template>
  <ControlOverlay
    :name="`${request.requestedBy} · ${timeAgo(request.requestedAt, now)}`"
    :value="request.year ? `${request.title} (${request.year})` : request.title"
    @close="emit('close')"
  >
    <div class="request-actions">
      <div class="request-actions__details">
        <SeerrPoster class="request-actions__poster" :src="request.posterUrl" :title="request.title" />
        <div class="request-actions__text">
          <span class="request-actions__kind">{{ requestKind(request) }}</span>
          <p v-if="request.overview" class="request-actions__overview">{{ request.overview }}</p>
        </div>
      </div>
      <SettingsButton icon="check-circle" strong :disabled="busy" @click="decide('approve')">Approve</SettingsButton>
      <SettingsButton icon="close-circle" :disabled="busy" @click="decide('decline')">Decline</SettingsButton>
      <p v-if="error" class="request-actions__error">{{ error }}</p>
    </div>
  </ControlOverlay>
</template>

<style scoped>
.request-actions {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.6rem;
  width: min(24rem, calc(100vw - 2rem));
}

.request-actions__details {
  display: flex;
  gap: 0.9rem;
  margin-bottom: 0.4rem;
}

.request-actions__poster {
  width: 6rem;
}

.request-actions__text {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 0;
}

.request-actions__kind {
  font-size: var(--text-sm);
  color: var(--ink-70);
}

.request-actions__overview {
  font-size: var(--text-sm);
  line-height: 1.45;
  color: var(--ink-80);
  display: -webkit-box;
  -webkit-line-clamp: 7;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.request-actions__error {
  font-size: var(--text-sm);
  text-align: center;
  color: var(--danger);
}
</style>
