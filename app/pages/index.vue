<script setup lang="ts">
// The dashboard itself is DashboardPage, rendered by app.vue outside
// NuxtPage so it can stay laid out while Settings is open. This route only
// has to exist. Docs: docs/settings.md#kept-alive.
</script>

<template>
  <!-- An element, not nothing: a DOM-less page renders a comment in dev
       but nothing in production SSR, which breaks hydration (issue #2) -->
  <div hidden />
</template>
