<script setup lang="ts">
import type { Summary } from '#shared/types/summary'
import { parseSummary } from '#shared/utils/summaryParser'

// One catch-up paragraph in soft ink. Priority phrases are full ink; tapping
// one opens its context underneath. It closes itself after a while so the
// screen settles back to the glance.
const props = defineProps<{ summary: Summary }>()

const AUTO_CLOSE_MS = 30_000

const segments = computed(() => parseSummary(props.summary.text))
const openId = ref<string | null>(null)
const openPriority = computed(() => (openId.value ? props.summary.priorities[openId.value] : undefined))

let closeTimer: ReturnType<typeof setTimeout> | undefined

function toggle(id: string) {
  clearTimeout(closeTimer)
  openId.value = openId.value === id ? null : id
  if (openId.value) closeTimer = setTimeout(() => { openId.value = null }, AUTO_CLOSE_MS)
}

// A new summary replaces whatever was open
watch(() => props.summary, () => {
  clearTimeout(closeTimer)
  openId.value = null
})
onBeforeUnmount(() => clearTimeout(closeTimer))
</script>

<template>
  <div class="summary">
    <p class="summary__text">
      <template v-for="(segment, i) in segments" :key="i">
        <template v-if="segment.type === 'text'">{{ segment.content }}</template>
        <!-- A span, not a <button>: browsers lay buttons out as inline-block
             (centred text, no wrapping across lines), so a long phrase
             jumped onto its own line. Keyboard access is added back. -->
        <span
          v-else
          role="button"
          tabindex="0"
          class="summary__priority"
          :aria-expanded="openId === segment.id"
          @click="toggle(segment.id)"
          @keydown.enter.prevent="toggle(segment.id)"
          @keydown.space.prevent="toggle(segment.id)"
        >{{ segment.content }}</span>
      </template>
    </p>
    <SummaryContext v-if="openPriority" :key="openId!" :priority="openPriority" />
  </div>
</template>

<style scoped>
.summary {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.summary__text {
  max-width: 54rem;
  font-size: var(--text-2xl);
  line-height: 1.55;
  color: var(--ink-60);
  text-wrap: pretty;
}

/* Narrow column (phones, or a tablet with the panel open beside it): the
   wall-sized type crowds a phone, so step it down. Same breakpoint as
   SummaryHeader (@3xl). */
@container (width < 48rem) {
  .summary__text {
    font-size: var(--text-lg);
    line-height: 1.5;
  }
}

/* Inline, reads as part of the sentence: only weight and ink set it apart.
   The underline appears while its context is open. */
.summary__priority {
  display: inline;
  font-weight: 500;
  color: var(--ink-100);
  /* A theme's highlighter, if any; wraps cleanly across lines */
  background: var(--priority-mark);
  padding: 0 var(--priority-mark-pad);
  border-radius: var(--radius-sm);
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
  border: 0;
  cursor: pointer;
  text-decoration: underline;
  text-decoration-color: transparent;
  text-decoration-thickness: 2px;
  text-underline-offset: 0.3em;
  transition: text-decoration-color 0.15s;

  &[aria-expanded="true"] {
    text-decoration-color: var(--ink-100);
  }

  &:focus-visible {
    outline: 2px solid var(--ink-100);
    outline-offset: 3px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .summary__priority {
    transition: none;
  }
}
</style>
