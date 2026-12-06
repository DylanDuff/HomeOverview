<script setup lang="ts">
import type { SenderLogo } from '#shared/utils/senderLogos'

// A sender's round avatar: a bundled logo for an authenticated well-known
// sender (public/sender-logos, see shared/utils/senderLogos.ts), else
// their initials (senderInitials)
defineProps<{ from: string, logo?: SenderLogo, size?: 'md' | 'lg' }>()
</script>

<template>
  <span class="email-avatar" :class="[`email-avatar--${size ?? 'md'}`, { 'email-avatar--logo': logo }]" aria-hidden="true">
    <img v-if="logo" class="email-avatar__logo" :src="`/sender-logos/${logo}.svg`" alt="" draggable="false">
    <template v-else>{{ senderInitials(from) }}</template>
  </span>
</template>

<style scoped>
.email-avatar {
  flex: none;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: var(--radius-round);
  background: var(--ink-10);
  color: var(--ink-80);
  font-weight: 600;
  letter-spacing: 0.02em;
}

.email-avatar__logo {
  width: 100%;
  height: 100%;
}

/* White logo grounds (Google, Cloudflare) need an edge on light themes */
.email-avatar--logo {
  box-shadow: 0 0 0 1px var(--ink-10);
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
