<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// The night layout's time, with the cut-paper hills standing along the
// bottom of the screen behind it (paper.css turns the page dark).
defineProps<ThemePartProps>()

const { clock, meridiem } = useDateTime()
const { timePress } = useHeaderPress()
</script>

<template>
  <p class="paper-night" v-on="timePress">
    <PaperScene foot />
    {{ clock }}<span class="paper-night__meridiem">{{ meridiem }}</span>
  </p>
</template>

<style scoped>
.paper-night {
  font-size: clamp(6rem, 21cqw, 12rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.05em;
}

.paper-night__meridiem {
  margin-left: 0.1em;
  font-size: 0.35em;
  letter-spacing: -0.02em;
}
</style>
