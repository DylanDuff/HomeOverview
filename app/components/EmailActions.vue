<script setup lang="ts">
import type { Email } from '#shared/types/email'

// Long-press menu for one inbox message (EmailSection). Mark as read sets
// the flag on the mail server; hiding a sender only affects the dashboard
// and can be undone in Settings > Email.
const props = defineProps<{ email: Email }>()
const emit = defineEmits<{ close: [] }>()

const store = useEmailStore()
const busy = ref(false)
const error = ref<string | null>(null)

async function run(action: (email: Email) => Promise<void>) {
  busy.value = true
  error.value = null
  try {
    await action(props.email)
    emit('close')
  }
  catch (failure) {
    error.value = (failure as { data?: { message?: string } }).data?.message ?? 'That didn\'t work. Try again.'
    await refreshNuxtData()
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <ControlOverlay :name="`${senderAddress(email.from)} · ${email.subject}`" :value="senderName(email.from)" @close="emit('close')">
    <div class="email-actions">
      <SettingsButton v-if="email.unread" icon="check-circle" strong :disabled="busy" @click="run(store.markRead)">
        Mark as read
      </SettingsButton>
      <SettingsButton icon="eye-closed" :disabled="busy" @click="run(store.hideSender)">
        Hide this sender
      </SettingsButton>
      <p v-if="error" class="email-actions__error">{{ error }}</p>
    </div>
  </ControlOverlay>
</template>

<style scoped>
.email-actions {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.6rem;
  width: min(20rem, calc(100vw - 2rem));
}

.email-actions__error {
  font-size: var(--text-sm);
  text-align: center;
  color: var(--danger);
}
</style>
