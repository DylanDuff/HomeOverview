<script setup lang="ts">
// A sender's round avatar: their initials (senderInitials)
defineProps<{ from: string, size?: 'md' | 'lg' }>()
</script>

<template>
  <span class="email-avatar" :class="`email-avatar--${size ?? 'md'}`" aria-hidden="true">{{ senderInitials(from) }}</span>
</template>

<style scoped>
.email-avatar {
  flex: none;
  display: grid;
  place-items: center;
  border-radius: var(--radius-round);
  background: var(--ink-10);
  color: var(--ink-80);
  font-weight: 600;
  letter-spacing: 0.02em;
}

.email-avatar--md {
  width: 2.375rem;
  height: 2.375rem;
  font-size: 0.8rem;
}

.email-avatar--lg {
  width: 3rem;
  height: 3rem;
  font-size: 1rem;
}
</style>
