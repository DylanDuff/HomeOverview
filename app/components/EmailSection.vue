<script setup lang="ts">
import type { Email } from '#shared/types/email'

// The household's inbox, live from its IMAP accounts (Settings > Email).
// Long press a message for Mark as read / Hide sender (EmailActions).
const { data: email, emails, configured, pending, error } = storeToRefs(useEmailStore())
const { now } = useDateTime()

// More than one account: say which one each message came to
const showAccount = computed(() => new Set(emails.value.map(item => item.account)).size > 1)

// Keyed by id so the menu closes if the message leaves the list
const actionsId = ref<string | null>(null)
const actionsFor = computed(() => emails.value.find(item => item.id === actionsId.value))

// One handler set per message, kept across re-renders (a live update or
// the clock ticking mid-press mustn't lose the press)
const presses = new Map<string, ReturnType<typeof useLongPress>>()
function itemPress(item: Email) {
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
      <div class="action-list">
        <div v-for="n in 3" :key="n" class="action-item action-item--skeleton" />
      </div>
    </template>

    <template v-else-if="error || !email">
      <p class="status-msg">Failed to load inbox.</p>
    </template>

    <template v-else>
      <ul v-if="emails.length" class="action-list">
        <li
          v-for="item in emails"
          :key="item.id"
          class="action-item"
          :class="{ 'action-item--read': !item.unread }"
          v-on="itemPress(item)"
        >
          <span class="action-item__title">{{ item.subject }}</span>
          <span class="action-item__sender">
            {{ senderName(item.from) }}<template v-if="showAccount"> · {{ item.account }}</template><template v-if="item.receivedAt"> · {{ timeAgo(item.receivedAt, now) }}</template>
          </span>
          <span v-if="item.summary" class="action-item__desc">{{ item.summary }}</span>
        </li>
      </ul>
      <p v-else-if="configured" class="status-msg">Nothing needs your attention.</p>
      <p v-else class="status-msg">Add an email account in Settings to see your inbox here.</p>
    </template>
  </div>

  <!-- Teleported so the overlay isn't clipped by the side panel -->
  <Teleport to="body">
    <Transition name="control-overlay">
      <EmailActions v-if="actionsFor" :email="actionsFor" @close="actionsId = null" />
    </Transition>
  </Teleport>
</template>

<style scoped>
.status-msg {
  font-size: var(--text-base);
  opacity: 0.5;
}

.action-list {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  list-style: none;
  padding: 0;
  margin: 0;
}

.action-item {
  /* Long press is ours; no text selection or callout */
  -webkit-touch-callout: none;
  user-select: none;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.55rem 0.65rem;
  border-radius: var(--radius-sm);
  background: rgba(var(--ink-rgb), 0.05);
  border-left: 2px solid var(--ink-20);
}

.action-item--read {
  border-left-color: transparent;

  .action-item__title {
    font-weight: 400;
    color: var(--ink-60);
  }
}

.action-item--skeleton {
  height: 3.5rem;
  background: var(--ink-10);
  border-left: none;
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.action-item__title {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--ink-90);
  line-height: 1.3;
}

.action-item__sender {
  font-size: 0.7rem;
  color: var(--ink-40);
  line-height: 1.2;
}

.action-item__desc {
  font-size: var(--text-xs);
  color: var(--ink-60);
  line-height: 1.45;
  margin-top: 0.15rem;
  /* IMAP previews run long; agent summaries are one sentence anyway */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
