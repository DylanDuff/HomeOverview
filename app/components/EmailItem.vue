<script setup lang="ts">
import type { Email } from '#shared/types/email'

// One inbox row: who it's from leads (initials avatar), then subject and a
// one-line preview. Unread rows get full weight and a dot by the time.
// EmailSection groups rows by account, so the account isn't repeated here;
// other accounts the same message reached show as "Also to …".
const props = defineProps<{ email: Email }>()
const { now } = useDateTime()

const alsoTo = computed(() => props.email.copies?.map(copy => copy.account).join(', '))
</script>

<template>
  <li class="email-item" :class="{ 'email-item--read': !email.unread }">
    <span class="email-item__avatar" aria-hidden="true">{{ senderInitials(email.from) }}</span>
    <div class="email-item__body">
      <div class="email-item__top">
        <span class="email-item__sender">{{ senderName(email.from) }}</span>
        <span v-if="email.unread" class="email-item__dot" aria-label="Unread" />
        <span v-if="email.receivedAt" class="email-item__time">{{ timeAgo(email.receivedAt, now, { compact: true }) }}</span>
      </div>
      <span class="email-item__subject">{{ email.subject }}</span>
      <span v-if="email.summary" class="email-item__preview">{{ email.summary }}</span>
      <span v-if="alsoTo" class="email-item__also">Also to {{ alsoTo }}</span>
    </div>
  </li>
</template>

<style scoped>
.email-item {
  /* Long press is ours; no text selection or callout */
  -webkit-touch-callout: none;
  user-select: none;
  display: flex;
  gap: 0.7rem;
  padding: 0.65rem 0.15rem;
  /* A hairline even where a theme's --rule is heavy (Bauhaus) */
  border-bottom: 1px solid var(--ink-10);

  &:last-child {
    border-bottom: none;
  }
}

.email-item__avatar {
  flex: none;
  width: 2.375rem;
  height: 2.375rem;
  display: grid;
  place-items: center;
  border-radius: var(--radius-round);
  background: var(--ink-10);
  color: var(--ink-80);
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.email-item__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.05rem;
}

.email-item__top {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.email-item__sender,
.email-item__subject,
.email-item__preview {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.email-item__sender {
  flex: 1;
  min-width: 0;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--ink-100);
}

.email-item__dot {
  flex: none;
  width: 0.45rem;
  height: 0.45rem;
  border-radius: var(--radius-round);
  background: var(--ink-100);
}

.email-item__time {
  flex: none;
  font-size: var(--text-xs);
  color: var(--ink-100);
  font-variant-numeric: tabular-nums;
}

.email-item__subject {
  font-size: 0.85rem;
  color: var(--ink-80);
}

.email-item__preview {
  font-size: 0.78rem;
  color: var(--ink-40);
}

.email-item__also {
  margin-top: 0.1rem;
  font-size: 0.72rem;
  color: var(--ink-40);
}

.email-item--read {
  .email-item__sender {
    font-weight: 500;
    color: var(--ink-60);
  }

  .email-item__subject {
    color: var(--ink-50);
  }

  .email-item__time {
    color: var(--ink-40);
  }
}
</style>
