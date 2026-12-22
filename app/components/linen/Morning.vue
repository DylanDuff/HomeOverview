<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// Linen's weekday column: the default order, with the day as a line of
// stitching between the header and the summary. docs/themes.md#linen.
defineProps<ThemePartProps>()
</script>

<template>
  <LinenHeader :layout="layout" />
  <LinenDayThread />
  <LatestUpdates />
  <News />
</template>
