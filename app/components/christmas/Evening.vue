<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// Christmas's weekday evening: the default sections as gift tags
// (christmas.css), with the doors still to open between them and anything
// urgent. docs/themes.md#christmas.
defineProps<ThemePartProps>()
</script>

<template>
  <ChristmasHeader :layout="layout" />
  <div class="christmas-tags">
    <LeadTomorrow />
    <LeadTonight />
  </div>
  <ChristmasDoorsLeft />
  <LeadUrgentEmails />
</template>

<style scoped>
.christmas-tags {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
  gap: 1.25rem;
}
</style>
