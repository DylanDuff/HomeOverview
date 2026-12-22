<script setup lang="ts">
// One advent calendar door. `today` is lit; `open` shows what was behind it
// (the slot); `shut` shows its number large unless the slot has more to say.
defineProps<{ day: number, state: 'open' | 'today' | 'shut' }>()
</script>

<template>
  <li class="advent-door" :class="`advent-door--${state}`">
    <span v-if="$slots.default" class="advent-door__day">{{ day }}</span>
    <slot><span class="advent-door__number">{{ day }}</span></slot>
  </li>
</template>

<style scoped>
.advent-door {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 0;
  overflow: hidden;
  border-radius: 4px;
  background: var(--door, var(--cranberry));
  box-shadow: inset 0 0 0 1.5px rgba(var(--gold-rgb), 0.4), 0 2px 3px rgba(0, 0, 0, 0.4);
  text-align: center;
  color: var(--ink-100);
}

.advent-door--open {
  background: var(--door-open);
  box-shadow: inset 0 3px 9px rgba(0, 0, 0, 0.55);
  color: var(--gold);
}

.advent-door--today {
  z-index: 1;
  background: var(--door-lit);
  box-shadow: 0 0 0 3px var(--gold), 0 0 26px 6px rgba(var(--gold-rgb), 0.5);
  color: var(--on-gold);
}

.advent-door__day {
  position: absolute;
  top: 0.3rem;
  left: 0.45rem;
  font-size: 0.875rem;
  line-height: 1;
  opacity: 0.85;
}

.advent-door__number {
  font-family: var(--font-display);
  font-size: 2.1rem;
  font-style: italic;
  font-weight: 600;
  line-height: 1;
}
</style>
