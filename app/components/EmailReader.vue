<script setup lang="ts">
import type { EmailBody, EmailEdit, EmailThreadMessage } from '#shared/types/email'

// Tap an inbox row to read it here, like a news story in LinkPopover. The
// message and the replies it quotes show as a short chat
// (EmailChatMessage), split and cleaned on the server
// (server/utils/emailBody.ts), opened scrolled to the newest at the
// bottom. Opening marks it read; Archive and Mark unread
// act on every copy (useEmailStore().edit) and close the dialog. Links
// open in LinkPopover, which stacks above this. Docs: docs/email.md.
const { email, close, loadBody } = useEmailReader()
const store = useEmailStore()

const body = ref<EmailBody | null>(null)
const scroller = ref<HTMLElement | null>(null)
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
    store.edit({ ...opened }, 'read').catch(() => {})
    // Every copy is read now, so Mark unread knows what to undo
    email.value = { ...opened, unread: false, copies: opened.copies?.map(copy => ({ ...copy, unread: false })) }
  }

  loading.value = true
  try {
    const result = await loadBody(id)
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

// Newest at the bottom, like a chat: once the thread has rendered, and
// again next frame in case layout (fonts, the open transition) moved it
watch([body, scroller], () => {
  const scrollToEnd = () => {
    if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight
  }
  scrollToEnd()
  requestAnimationFrame(scrollToEnd)
}, { flush: 'post' })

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

// Older messages: "Name <address>" and the date their quote header gave
function fromOf(message: EmailThreadMessage): string {
  return message.name && message.address ? `${message.name} <${message.address}>` : (message.name ?? message.address ?? '')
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

    <div v-if="email" ref="scroller" class="email-reader">
      <div class="email-reader__thread">
        <div v-if="loading" class="email-reader__loading" aria-label="Loading">
          <EmailAvatar :from="email.from" :logo="email.logo" size="lg" />
          <div class="email-reader__skeletons">
            <div v-for="width in ['70%', '90%', '45%']" :key="width" class="email-reader__skeleton" :style="{ width }" />
          </div>
        </div>

        <template v-else-if="body">
          <p v-if="body.trimmed" class="email-reader__note">Older messages and signatures hidden</p>
          <template v-for="(message, index) in body.messages" :key="index">
            <EmailChatMessage
              v-if="index < body.messages.length - 1"
              :from="fromOf(message)"
              :meta="message.date"
              :mine="message.mine"
              :paragraphs="message.paragraphs"
            />
            <EmailChatMessage
              v-else
              :from="email.from"
              :logo="email.logo"
              :meta="[senderAddress(email.from), received].filter(Boolean).join(' · ')"
              :mine="false"
              :paragraphs="message.paragraphs"
            />
          </template>
          <p v-if="!body.messages.length" class="email-reader__note">This email has no text.</p>
          <p v-if="body.truncated" class="email-reader__note">The rest of this email is too long to show here.</p>
        </template>

        <p v-if="error" class="email-reader__error">{{ error }}</p>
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

.email-reader__thread {
  display: flex;
  flex-direction: column;
  gap: 1.75rem;
  max-width: 50rem;
  margin: 0 auto;
}

.email-reader__loading {
  display: flex;
  gap: 0.85rem;
}

.email-reader__skeletons {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding-top: 3.2rem;
}

.email-reader__skeleton {
  height: 2.9rem;
  border-radius: var(--radius-2xl);
  background: var(--bubble);
  animation: email-reader-pulse 1.5s ease-in-out infinite;
}

.email-reader__note {
  margin: 0;
  font-size: var(--text-xs);
  text-align: center;
  color: var(--ink-40);
}

.email-reader__error {
  margin: 0;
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
}
</style>
