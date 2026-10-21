<script setup lang="ts">
import { SUMMARY_ICONS, parseListItem, relativeDayLabel } from '~/composables/useSummaryParser'

// List layout: optional one-sentence lead, then one row per item in the
// author's order. Rows: icon, label, note, date. Important rows are accented.
const props = defineProps<{ lead?: string, items: string[] }>()

const rows = computed(() => props.items.map(parseListItem).filter(item => item !== null))
</script>

<template>
  <div class="summary-list">
    <p v-if="lead" class="summary-list__lead">{{ lead }}</p>
    <ul class="summary-list__items">
      <li
        v-for="(row, i) in rows"
        :key="i"
        class="summary-list__item"
        :class="[`tone-${row.type}`, { 'summary-list__item--important': row.important }]"
      >
        <AppIcon :name="SUMMARY_ICONS[row.type]" :size="22" class="summary-list__icon" />
        <span class="summary-list__text">
          {{ row.content }}
          <span v-if="row.note" class="summary-list__note">{{ row.note }}</span>
        </span>
        <span v-if="row.date" class="summary-list__date">{{ relativeDayLabel(row.date) }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.summary-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.summary-list__lead {
  font-size: var(--text-lg);
  line-height: 1.6;
}

.summary-list__items {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.summary-list__item {
  display: grid;
  grid-template-columns: 1.75rem 1fr auto;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 0;
  border-top: 1px solid var(--white-trans-10);

  &:first-child {
    border-top: none;
  }
}

/* Colour is reserved for the icon so the list reads calm; important rows
   also colour their label and date */
.summary-list__icon {
  color: var(--tone);
}

.summary-list__text {
  font-size: var(--text-lg);
  color: var(--white-trans-90);
}

.summary-list__note {
  margin-left: 0.4rem;
  color: var(--white-trans-50);
}

.summary-list__date {
  font-size: var(--text-base);
  color: var(--white-trans-50);
  white-space: nowrap;
}

.summary-list__item--important {
  .summary-list__text,
  .summary-list__date {
    color: var(--tone);
  }
}
</style>
