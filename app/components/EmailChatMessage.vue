<script setup lang="ts">
import type { EmailSpan } from '#shared/types/email'
import type { SenderLogo } from '#shared/utils/senderLogos'

// One message in the email reader's chat: one bubble, its paragraphs
// spaced inside it. Drawn lines (-----, <hr>) come as rule paragraphs and
// leading "Field:" names as labels (server/utils/emailBody.ts). Theirs sit on the left under an avatar, name and date; the
// household's own replies (`mine`) sit on the right in the accent bubble,
// labelled "You". Text renders as Vue text nodes, never v-html; links go
// through the link popover.
defineProps<{
  from: string // "Name <address>" for the avatar and name
  meta?: string // address, date
  logo?: SenderLogo
  mine: boolean
  paragraphs: EmailSpan[][]
}>()
</script>

<template>
  <div class="email-message" :class="{ 'email-message--mine': mine }">
    <EmailAvatar v-if="!mine" :from="from" :logo="logo" size="lg" />
    <div class="email-message__column">
      <div class="email-message__sender">
        <span class="email-message__name">{{ mine ? 'You' : senderName(from) }}</span>
        <span v-if="meta" class="email-message__meta">{{ meta }}</span>
      </div>
      <div class="email-message__bubble">
        <template v-for="(paragraph, index) in paragraphs" :key="index">
          <hr v-if="paragraph[0]?.rule" class="email-message__rule">
          <p v-else class="email-message__paragraph">
            <template v-for="(span, spanIndex) in paragraph" :key="spanIndex">
              <a v-if="span.href" :href="span.href" class="email-message__link">{{ span.text }}</a>
              <span v-else-if="span.label" class="email-message__label">{{ span.text }}</span>
              <template v-else>{{ span.text }}</template>
            </template>
          </p>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.email-message {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  /* Room on the far side, so a chat reads left and right */
  padding-right: 3rem;
}

.email-message--mine {
  justify-content: flex-end;
  padding-right: 0;
  padding-left: 6rem;
}

.email-message__column {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.email-message--mine .email-message__column {
  align-items: flex-end;
}

.email-message__sender {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  padding: 0.2rem 0.25rem 0.1rem;
}

.email-message--mine .email-message__sender {
  align-items: flex-end;
}

.email-message__name {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--ink-100);
}

.email-message__meta {
  font-size: var(--text-xs);
  color: var(--ink-50);
  overflow-wrap: anywhere;
}

/* The tail corner points at the sender */
.email-message__bubble {
  max-width: 100%;
  padding: 0.75rem 1.05rem;
  border: 1px solid var(--bubble-edge);
  border-radius: var(--radius-2xl);
  border-top-left-radius: var(--radius-sm);
  background: var(--bubble);
  color: var(--ink-90);
  font-size: var(--text-base);
  line-height: 1.45;
}

.email-message--mine .email-message__bubble {
  border-color: var(--bubble-mine-edge);
  border-radius: var(--radius-2xl);
  border-top-right-radius: var(--radius-sm);
  background: var(--bubble-mine);
  color: var(--on-bubble-mine);
}

.email-message__paragraph {
  margin: 0.7em 0 0;
  white-space: pre-line;
  overflow-wrap: anywhere;

  &:first-child {
    margin-top: 0;
  }
}

.email-message__label {
  margin-right: 0.3em;
  font-weight: 600;
  opacity: 0.7;
}

.email-message__rule {
  margin: 0.85em 0 0;
  border: none;
  border-top: 1px solid currentColor;
  opacity: 0.2;
}

.email-message__link {
  color: var(--link);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.email-message--mine .email-message__link {
  color: inherit;
}

@media (width < 48rem) {
  .email-message {
    gap: 0.6rem;
    padding-right: 1.5rem;
  }

  .email-message--mine {
    padding-right: 0;
    padding-left: 2.5rem;
  }
}
</style>
