<script setup lang="ts">
import type { EmailAccountInput, EmailAccountView, EmailSecurity, EmailShow } from '#shared/types/email'

// Add or edit one IMAP account (Settings > Email). The server logs in with
// the details before saving, so errors here are real login results. When
// editing, a blank password keeps the saved one (the page never sees it).
const props = defineProps<{ account?: EmailAccountView }>()
const emit = defineEmits<{ saved: [EmailAccountView], cancel: [] }>()

// Servers for common providers, filled in from the address's domain.
// Outlook.com is missing on purpose: Microsoft no longer accepts passwords
// over IMAP for personal accounts.
const KNOWN_HOSTS: Record<string, string> = {
  'gmail.com': 'imap.gmail.com',
  'googlemail.com': 'imap.gmail.com',
  'icloud.com': 'imap.mail.me.com',
  'me.com': 'imap.mail.me.com',
  'mac.com': 'imap.mail.me.com',
  'yahoo.com': 'imap.mail.yahoo.com',
  'fastmail.com': 'imap.fastmail.com',
}

const PORTS: Record<EmailSecurity, number> = { tls: 993, starttls: 143 }

const SECURITY_OPTIONS: { value: EmailSecurity, label: string }[] = [
  { value: 'tls', label: 'SSL/TLS' },
  { value: 'starttls', label: 'STARTTLS' },
]

const SHOW_OPTIONS: { value: EmailShow, label: string }[] = [
  { value: 'unread', label: 'Unread' },
  { value: 'latest', label: 'Latest' },
]

const form = reactive<Required<EmailAccountInput>>({
  label: props.account?.label ?? '',
  host: props.account?.host ?? '',
  port: props.account?.port ?? PORTS.tls,
  security: props.account?.security ?? 'tls',
  username: props.account?.username ?? '',
  password: '',
  mailbox: props.account?.mailbox ?? 'INBOX',
  show: props.account?.show ?? 'unread',
})

const saving = ref(false)
const error = ref<string | null>(null)

// Typing an address fills the server and name if they're still empty
function fillFromAddress() {
  const domain = form.username.split('@')[1]?.toLowerCase()
  if (!domain) return
  if (!form.host && KNOWN_HOSTS[domain]) form.host = KNOWN_HOSTS[domain]
  if (!form.label) form.label = domain.split('.')[0]!.replace(/^./, letter => letter.toUpperCase())
}

// Switching security moves a standard port along with it
watch(() => form.security, (security, previous) => {
  if (form.port === PORTS[previous]) form.port = PORTS[security]
})

async function save() {
  saving.value = true
  error.value = null
  try {
    const saved = await $fetch<EmailAccountView>(
      props.account ? `/api/email/accounts/${props.account.id}` : '/api/email/accounts',
      { method: props.account ? 'PUT' : 'POST', body: { ...form, port: Number(form.port) } },
    )
    emit('saved', saved)
  }
  catch (failure) {
    error.value = (failure as { data?: { message?: string } }).data?.message ?? 'Couldn\'t save the account.'
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="email-form" @submit.prevent="save">
    <SettingsRow label="Email address" hint="Or whatever username the provider gives you.">
      <SettingsInput v-model="form.username" type="email" autocomplete="off" placeholder="you@example.com" aria-label="Email address" @blur="fillFromAddress" />
    </SettingsRow>
    <SettingsRow label="Password" :hint="account ? 'Leave blank to keep the saved one.' : 'Gmail, iCloud and Yahoo need an app password, not your normal one.'">
      <SettingsInput v-model="form.password" type="password" autocomplete="new-password" :placeholder="account ? 'Unchanged' : 'Password'" aria-label="Password" />
    </SettingsRow>
    <SettingsRow label="Name" hint="Shown beside each message.">
      <SettingsInput v-model="form.label" type="text" placeholder="e.g. Personal" aria-label="Account name" />
    </SettingsRow>
    <SettingsRow label="IMAP server">
      <div class="email-form__server">
        <SettingsInput v-model="form.host" type="text" inputmode="url" autocapitalize="off" placeholder="imap.example.com" aria-label="IMAP server" />
        <SettingsInput v-model.number="form.port" class="email-form__port" type="number" inputmode="numeric" aria-label="Port" />
      </div>
      <SegmentedControl v-model="form.security" :options="SECURITY_OPTIONS" label="Security" />
    </SettingsRow>
    <SettingsRow label="Show" hint="Unread keeps the list to what still needs reading." inline>
      <SegmentedControl v-model="form.show" :options="SHOW_OPTIONS" label="Show" />
    </SettingsRow>
    <SettingsRow label="Folder" hint="Usually INBOX." inline>
      <SettingsInput v-model="form.mailbox" type="text" autocapitalize="off" aria-label="Folder" />
    </SettingsRow>

    <p v-if="error" class="email-form__error">{{ error }}</p>
    <div class="email-form__actions">
      <SettingsButton type="button" :disabled="saving" @click="emit('cancel')">Cancel</SettingsButton>
      <SettingsButton type="submit" :icon="saving ? 'refresh' : undefined" :spin="saving" strong :disabled="saving || !form.username.trim() || !form.host.trim()">
        {{ saving ? 'Signing in…' : account ? 'Save' : 'Add account' }}
      </SettingsButton>
    </div>
  </form>
</template>

<style scoped>
.email-form__server {
  display: flex;
  gap: 0.6rem;
}

.email-form__port {
  flex: 0 0 6rem;
}

.email-form__error {
  padding-top: 1rem;
  font-size: var(--text-sm);
  color: var(--danger);
}

.email-form__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem;
  padding: 1rem 0;
}
</style>
