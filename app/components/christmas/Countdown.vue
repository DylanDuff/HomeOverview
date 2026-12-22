<script setup lang="ts">
// "3 sleeps till Christmas", the figure as large as the parent's font size
// makes it. On the shared clock, so SSR and hydration agree.
const { now } = useDateTime()
const countdown = computed(() => christmasCountdown(new Date(now.value)))
</script>

<template>
  <p class="christmas-countdown" :class="{ 'christmas-countdown--long': (countdown.figure ?? 0) > 9, 'christmas-countdown--day': countdown.figure === null }">
    <span v-if="countdown.figure !== null" class="christmas-countdown__figure">{{ countdown.figure }}</span>
    <span class="christmas-countdown__words">{{ countdown.words }}</span>
  </p>
</template>

<style scoped>
.christmas-countdown {
  display: flex;
  /* Three figures push the words onto a second line */
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.35em;
  font-family: var(--font-display);
  font-weight: 500;
}

/* Lining figures: Playfair's default 3 hangs under the line */
.christmas-countdown__figure {
  font-size: var(--countdown-figure, 5em);
  font-variant-numeric: lining-nums;
  line-height: 0.76;
  letter-spacing: -0.04em;
  color: var(--gold);

  .christmas-countdown--long & {
    font-size: calc(var(--countdown-figure, 5em) * 0.7);
  }
}

.christmas-countdown__words {
  max-width: 7em;
  font-style: italic;
  line-height: 1.05;
  color: var(--ink-100);

  /* The day itself: the greeting takes the figure's place */
  .christmas-countdown--day & {
    font-size: 1.9em;
    color: var(--gold);
  }
}
</style>
