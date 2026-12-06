<script setup lang="ts">
import type { EmailSpan } from '#shared/types/email'

// A run of email text (EmailChatMessage): links, bold, italic and
// "Field:" labels, as Vue text nodes. Never v-html.
defineProps<{ spans: EmailSpan[] }>()
</script>

<template>
  <template v-for="(span, index) in spans" :key="index">
    <a v-if="span.href" :href="span.href" class="email-text__link" :class="{ 'email-text--strong': span.strong, 'email-text--em': span.em }">{{ span.text }}</a>
    <span v-else-if="span.label" class="email-text__label">{{ span.text }}</span>
    <span v-else-if="span.strong || span.em" :class="{ 'email-text--strong': span.strong, 'email-text--em': span.em }">{{ span.text }}</span>
    <template v-else>{{ span.text }}</template>
  </template>
</template>

<style scoped>
.email-text__link {
  color: var(--link);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.email-text__label {
  margin-right: 0.3em;
  font-weight: 600;
  opacity: 0.7;
}

.email-text--strong {
  font-weight: 600;
}

.email-text--em {
  font-style: italic;
}
</style>
