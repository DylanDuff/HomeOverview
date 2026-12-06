<script setup lang="ts">
import type { EmailBody, EmailEdit } from '#shared/types/email'

// Tap an inbox row to read it here, like a news story in LinkPopover. Only
// what the sender wrote is shown, as chat bubbles (one per paragraph): the
// server cuts quoted replies and signatures (server/utils/emailBody.ts), so
// there's no thread view. Opening marks it read; Archive and Mark unread
// act on every copy (useEmailStore().edit) and close the dialog. Links
// open in LinkPopover, which stacks above this. Docs: docs/email.md.
const { email, close } = useEmailReader()
const store = useEmailStore()

const body = ref<EmailBody | null>(null)
const loading = ref(false)
const busy = ref(false)
const error = ref<string | null>(null)

const kicker = computed(() => {
  if (!email.value) return ''
  const others = email.value.copies?.map(copy => copy.account) ?? []
  return [email.value.account, ...others].join(' · ')
})

const received = computed(() => {
  if (!email.value?.receivedAt) return ''
  const date = new Date(email.value.receivedAt)
  return `${date.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })}, ${shortTime(date)}`
})

watch(() => email.value?.id, async (id) => {
  body.value = null
  error.value = null
  if (!id) return
  const opened = email.value!
  if (opened.unread) {
    opened.unread = false
    store.edit(opened, 'read').catch(() => {})
  }

  loading.value = true
  try {
    const result = await $fetch<EmailBody>('/api/email/body', { query: { id } })
    // Ignore a slow response for a message that's since been closed
    if (id === email.value?.id) body.value = result
  }
  catch (failure) {
    if (id === email.value?.id) error.value = messageOf(failure, 'Couldn\'t load this email.')
  }
  finally {
    if (id === email.value?.id) loading.value = false
  }
})

async function act(change: EmailEdit) {
  if (!email.value) return
  busy.value = true
  error.value = null
  try {
    await store.edit(email.value, change)
    close()
  }
  catch (failure) {
    error.value = messageOf(failure, 'That didn\'t work. Try again.')
    await refreshNuxtData()
  }
  finally {
    busy.value = false
  }
}

function messageOf(failure: unknown, fallback: string): string {
  return (failure as { data?: { message?: string } }).data?.message ?? fallback
}
</script>

<template>
  <ReaderDialog :open="!!email" :kicker="kicker" :title="email?.subject" @close="close">
    <template #actions>
      <ReaderDialogButton icon="archive" label="Archive" show-label :disabled="busy" @click="act('archive')" />
      <ReaderDialogButton icon="letter-unread" label="Mark unread" show-label :disabled="busy" @click="act('unread')" />
    </template>

    <div v-if="email" class="email-reader">
      <div class="email-reader__message">
        <EmailAvatar :from="email.from" :logo="email.logo" size="lg" />
        <div class="email-reader__column">
          <div class="email-reader__sender">
            <span class="email-reader__name">{{ senderName(email.from) }}</span>
            <span class="email-reader__meta">{{ [senderAddress(email.from), received].filter(Boolean).join(' · ') }}</span>
          </div>

          <div v-if="loading" class="email-reader__bubbles" aria-label="Loading">
            <div v-for="width in ['70%', '90%', '45%']" :key="width" class="email-reader__bubble email-reader__bubble--loading" :style="{ width }" />
          </div>

          <div v-else-if="body" class="email-reader__bubbles">
            <p v-for="(paragraph, index) in body.paragraphs" :key="index" class="email-reader__bubble">
              <template v-for="(span, spanIndex) in paragraph" :key="spanIndex">
                <a v-if="span.href" :href="span.href" class="email-reader__link">{{ span.text }}</a>
                <template v-else>{{ span.text }}</template>
              </template>
            </p>
            <p v-if="!body.paragraphs.length" class="email-reader__note">This email has no text.</p>
          </div>

          <p v-if="body?.truncated" class="email-reader__note">The rest of this email is too long to show here.</p>
          <p v-else-if="body?.trimmed" class="email-reader__note">Earlier replies and signature hidden</p>
          <p v-if="error" class="email-reader__error">{{ error }}</p>
        </div>
      </div>
    </div>
  </ReaderDialog>
</template>

<style scoped>
.email-reader {
  height: 100%;
  overflow-y: auto;
  padding: 2rem 1.5rem 3rem;
  overscroll-behavior: contain;
}

.email-reader__message {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  max-width: 46rem;
  margin: 0 auto;
}

.email-reader__column {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.email-reader__sender {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  padding: 0.2rem 0 0.1rem 0.25rem;
}

.email-reader__name {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--ink-100);
}

.email-reader__meta {
  font-size: var(--text-xs);
  color: var(--ink-50);
  overflow-wrap: anywhere;
}

/* Incoming chat bubbles: grouped, with the corners on the sender's side
   tucked in between bubbles */
.email-reader__bubbles {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
}

.email-reader__bubble {
  max-width: 100%;
  margin: 0;
  padding: 0.7rem 1rem;
  border: 1px solid var(--bubble-edge);
  border-radius: var(--radius-2xl);
  background: var(--bubble);
  color: var(--ink-90);
  font-size: var(--text-base);
  line-height: 1.45;
  white-space: pre-line;
  overflow-wrap: anywhere;

  &:not(:first-child) {
    border-top-left-radius: var(--radius-sm);
  }

  &:not(:last-child) {
    border-bottom-left-radius: var(--radius-sm);
  }
}

.email-reader__bubble--loading {
  height: 2.9rem;
  animation: email-reader-pulse 1.5s ease-in-out infinite;
}

.email-reader__link {
  color: var(--link);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.email-reader__note {
  margin: 0.25rem 0 0 0.25rem;
  font-size: var(--text-xs);
  color: var(--ink-40);
}

.email-reader__error {
  margin: 0.25rem 0 0 0.25rem;
  font-size: var(--text-sm);
  color: var(--danger);
}

@keyframes email-reader-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

@media (width < 48rem) {
  .email-reader {
    padding: 1.25rem 1rem 2rem;
  }

  .email-reader__message {
    gap: 0.6rem;
  }
}
</style>
