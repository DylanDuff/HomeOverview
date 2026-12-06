<script setup lang="ts">
import type { EmailBlock } from '#shared/types/email'
import type { SenderLogo } from '#shared/utils/senderLogos'

// One message in the email reader's chat: one bubble, its blocks
// (paragraphs, headings, lists, data tables, rules) spaced inside it, as
// server/utils/emailBody.ts parsed them. Wide tables scroll sideways in
// the bubble. Theirs sit on the left under an avatar, name and date; the
// household's own replies (`mine`) sit on the right in the accent bubble,
// labelled "You". Text renders as Vue text nodes, never v-html; links go
// through the link popover.
defineProps<{
  from: string // "Name <address>" for the avatar and name
  meta?: string // address, date
  logo?: SenderLogo
  mine: boolean
  blocks: EmailBlock[]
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
        <template v-for="(block, index) in blocks" :key="index">
          <hr v-if="block.kind === 'rule'" class="email-message__rule">
          <p v-else-if="block.kind === 'heading'" class="email-message__block email-message__heading">
            <EmailText :spans="block.spans" />
          </p>
          <component
            :is="block.ordered ? 'ol' : 'ul'"
            v-else-if="block.kind === 'list'"
            class="email-message__block email-message__list"
            :start="block.start"
          >
            <li v-for="(item, itemIndex) in block.items" :key="itemIndex">
              <EmailText :spans="item" />
            </li>
          </component>
          <div v-else-if="block.kind === 'table'" class="email-message__block email-message__table-scroll">
            <table class="email-message__table">
              <thead v-if="block.header">
                <tr>
                  <th v-for="(cell, column) in block.header" :key="column" :class="{ 'email-message__cell--numeric': block.numeric[column] }">
                    <EmailText :spans="cell" />
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, rowIndex) in block.rows" :key="rowIndex">
                  <td v-for="(cell, column) in row" :key="column" :class="{ 'email-message__cell--numeric': block.numeric[column] }">
                    <EmailText :spans="cell" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="email-message__block">
            <EmailText :spans="block.spans" />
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

.email-message__block {
  margin: 0.7em 0 0;
  white-space: pre-line;
  overflow-wrap: anywhere;

  &:first-child {
    margin-top: 0;
  }
}

.email-message__heading {
  margin-top: 0.9em;
  font-size: var(--text-lg);
  font-weight: 650;
  line-height: 1.3;
  color: inherit;
}

.email-message__list {
  padding-left: 1.4em;

  & li + li {
    margin-top: 0.25em;
  }

  & li::marker {
    opacity: 0.6;
  }
}

ul.email-message__list {
  list-style: disc;
}

ol.email-message__list {
  list-style: decimal;
}

/* Wide tables scroll inside the bubble instead of stretching it */
.email-message__table-scroll {
  max-width: 100%;
  overflow-x: auto;
  white-space: normal;
}

.email-message__table {
  border-collapse: collapse;
  font-size: var(--text-sm);
  font-variant-numeric: tabular-nums;

  & th,
  & td {
    padding: 0.35em 0.75em;
    text-align: left;
    vertical-align: top;
    white-space: pre-line;
    overflow-wrap: normal;
    border-top: 1px solid rgba(var(--ink-rgb), 0.1);
  }

  & th {
    font-weight: 600;
    border-top: none;
  }

  & th:first-child,
  & td:first-child {
    padding-left: 0;
  }

  & th:last-child,
  & td:last-child {
    padding-right: 0;
  }

  & tbody tr:first-child td {
    border-top: none;
  }

  & thead + tbody tr:first-child td {
    border-top: 1px solid rgba(var(--ink-rgb), 0.2);
  }
}

.email-message__table .email-message__cell--numeric {
  text-align: right;
  white-space: nowrap;
}

.email-message__rule {
  margin: 0.85em 0 0;
  border: none;
  border-top: 1px solid currentColor;
  opacity: 0.2;
}

.email-message--mine :deep(.email-text__link) {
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
