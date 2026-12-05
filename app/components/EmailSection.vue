<script setup lang="ts">
import type { Email } from '#shared/types/email'

// The household's inbox, live from its IMAP accounts (Settings > Email).
// With more than one account, grouped under each account's name in
// Settings order. Long press a message for Mark as read / Hide sender
// (EmailActions).
const { data: email, emails, accounts, configured, pending, error } = storeToRefs(useEmailStore())

// One account needs no headers: a single untitled group
const groups = computed(() => {
  if (accounts.value.length < 2) return [{ account: null, tone: 0, emails: emails.value }]
  return accounts.value.map((account, index) => {
    const mine = emails.value.filter(item => item.account === account)
    return { account, tone: index % 5 + 1, emails: mine, unread: mine.filter(item => item.unread).length }
  })
})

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
      <div class="email-list">
        <div v-for="n in 3" :key="n" class="email-skeleton" />
      </div>
    </template>

    <template v-else-if="error || !email">
      <p class="status-msg">Failed to load inbox.</p>
    </template>

    <template v-else>
      <div v-if="emails.length" class="email-groups">
        <section v-for="group in groups" :key="group.account ?? ''" class="email-group">
          <header v-if="group.account" class="email-group__header">
            <span class="email-group__mark" :style="{ background: `var(--calendar-${group.tone})` }" />
            <span class="email-group__name">{{ group.account }}</span>
            <span v-if="group.unread" class="email-group__count">{{ group.unread }} new</span>
          </header>
          <ul v-if="group.emails.length" class="email-list">
            <EmailItem v-for="item in group.emails" :key="item.id" :email="item" v-on="itemPress(item)" />
          </ul>
          <p v-else class="email-group__empty">Nothing new</p>
        </section>
      </div>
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

.email-groups {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.email-group__header {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0 0.15rem 0.4rem;
  border-bottom: var(--rule-width) solid var(--rule);
  font-size: var(--text-xs);
}

.email-group__mark {
  flex: none;
  width: 0.45rem;
  height: 0.45rem;
  border-radius: var(--radius-round);
}

.email-group__name {
  flex: 1;
  font-weight: 600;
  color: var(--ink-80);
}

.email-group__count {
  color: var(--ink-50);
}

.email-group__empty {
  margin: 0;
  padding: 0.6rem 0.15rem 0;
  font-size: var(--text-sm);
  color: var(--ink-40);
}

.email-list {
  display: flex;
  flex-direction: column;
  list-style: none;
  padding: 0;
  margin: 0;
}

.email-skeleton {
  height: 3.75rem;
  margin-bottom: 0.4rem;
  border-radius: var(--radius-sm);
  background: var(--ink-10);
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
</style>
