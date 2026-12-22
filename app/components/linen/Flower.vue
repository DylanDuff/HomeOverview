<script setup lang="ts">
// An embroidered daisy: eight stitches round a gold knot, in the current
// text colour. Draws at the origin, for use inside an <svg>.
const PETALS = Array.from({ length: 8 }, (_, index) => index * 45)
</script>

<template>
  <g class="linen-flower">
    <path v-for="angle in PETALS" :key="angle" d="M5 0H15" :transform="`rotate(${angle})`" />
    <circle r="4.5" />
  </g>
</template>

<style scoped>
.linen-flower {
  stroke: currentColor;
  stroke-width: 5.5;
  stroke-linecap: round;

  circle {
    stroke: none;
    fill: var(--gold);
  }
}
</style>
