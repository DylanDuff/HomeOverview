<script setup lang="ts">
import type { EmailAccountsResponse, EmailAccountView } from '#shared/types/email'

// Settings page section: the household's IMAP accounts. Their messages
// merge into the dashboard's Email page and stay live (server/utils/
// imapSync.ts). Passwords are encrypted on the server and never sent back.
// Docs: docs/email.md.
const { data, refresh } = useFetch<EmailAccountsResponse>('/api/email/accounts', { key: 'email-accounts' })
const accounts = computed(() => data.value?.accounts ?? [])

// null = list only, 'new' = adding, otherwise the id being edited
const editing = ref<string | null>(null)
const editingAccount = computed(() => accounts.value.find(account => account.id === editing.value))
const removing = ref<string | null>(null)

const { now } = useDateTime()

// Senders hidden from the dashboard with a long press on one of their emails
const { data: hidden } = useFetch<string[]>('/api/email/hidden', { key: 'email-hidden' })

async function unhide(address: string) {
  hidden.value = await $fetch<string[]>('/api/email/hidden', { method: 'POST', body: { address, hidden: false } })
}

// Connection status changes on the server: keep it current while open.
// Settings is kept alive (app.vue), so also stop while it's hidden.
let statusTimer: ReturnType<typeof setInterval> | null = null
function startStatus() {
  statusTimer ??= setInterval(refresh, 10_000)
}
function stopStatus() {
  if (statusTimer) clearInterval(statusTimer)
  statusTimer = null
}
onMounted(startStatus)
onActivated(startStatus)
onDeactivated(stopStatus)
onBeforeUnmount(stopStatus)

function statusText(account: EmailAccountView): string {
  const { state, error, syncedAt } = account.status
  if (state === 'error') return error ?? 'Can\'t connect.'
  if (state === 'connecting') return 'Connecting…'
  return `Up to date, checked ${timeAgo(syncedAt, now.value)}`
}

async function saved() {
  editing.value = null
  await refresh()
}

async function remove(id: string) {
  removing.value = id
  try {
    await $fetch(`/api/email/accounts/${id}`, { method: 'DELETE' })
    if (editing.value === id) editing.value = null
    await refresh()
  }
  finally {
    removing.value = null
  }
}
</script>

<template>
  <SettingsGroup
    v-if="data && !data.keyConfigured"
    title="Setup needed"
    description="Saved passwords are encrypted with a key that only the server knows. Add NUXT_EMAIL_KEY to the server's .env (openssl rand -hex 32 makes one), restart it, then come back here."
  />

  <SettingsGroup title="Accounts" description="Shared by every screen in the house. Nothing in your mailbox changes unless you mark an email as read.">
    <ul class="email-settings__list">
      <SettingsItem
        v-for="account in accounts"
        :key="account.id"
        :title="`${account.label} · ${account.username}`"
        :subtitle="statusText(account)"
        :icon="account.status.state === 'error' ? 'danger-circle' : 'letter'"
        :class="{ 'email-settings__item--error': account.status.state === 'error' }"
      >
        <SettingsIconButton icon="pen" :label="`Edit ${account.label}`" :disabled="!data?.keyConfigured" @click="editing = account.id" />
        <SettingsIconButton icon="close" :label="`Remove ${account.label}`" :disabled="removing === account.id" @click="remove(account.id)" />
      </SettingsItem>
    </ul>
    <p v-if="data && accounts.length === 0" class="email-settings__hint">
      No accounts yet. The Email page stays empty until you add one.
    </p>
    <div v-if="editing === null" class="email-settings__add">
      <SettingsButton icon="add" strong :disabled="!data?.keyConfigured" @click="editing = 'new'">Add account</SettingsButton>
    </div>
  </SettingsGroup>

  <SettingsGroup
    v-if="hidden?.length"
    title="Hidden senders"
    description="Long-pressing an email can hide its sender. Hidden on every screen, but still in your mailbox."
  >
    <ul class="email-settings__list">
      <SettingsItem v-for="address in hidden" :key="address" :title="address" icon="eye-closed">
        <SettingsButton @click="unhide(address)">Show again</SettingsButton>
      </SettingsItem>
    </ul>
  </SettingsGroup>

  <SettingsGroup
    v-if="editing !== null"
    :title="editingAccount ? `Edit ${editingAccount.label}` : 'Add an account'"
    description="Any IMAP mailbox. It signs in before saving."
  >
    <SettingsEmailAccountForm :key="editing" :account="editingAccount" @saved="saved" @cancel="editing = null" />
  </SettingsGroup>
</template>

<style scoped>
.email-settings__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.email-settings__item--error :deep(.settings-item__subtitle),
.email-settings__item--error :deep(.settings-item__icon) {
  color: var(--danger);
}

.email-settings__hint {
  padding: 1rem 0;
  font-size: var(--text-sm);
  color: var(--ink-50);
}

.email-settings__add {
  display: flex;
  padding: 1rem 0;
}
</style>
