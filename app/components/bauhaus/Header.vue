<script setup lang="ts">
import type { ThemePartProps } from '~/utils/themeParts'

// The Bauhaus theme's header: the poster's top row. The time fills a red
// block (blue in the evening) and the weather is a shape in the block
// beside it. docs/themes.md#bauhaus.
const props = defineProps<ThemePartProps>()

const { clock, weekday, formattedDate } = useDateTime()
const { greeting } = useGreeting(() => props.layout)
const { timePress, pickPress, picking } = useHeaderPress()
const { current, today } = useForecast()

const evening = computed(() => props.layout === 'weekdayEvening' || props.layout === 'weekendEvening')
const clearDay = computed(() => current.value?.weather[0]!.id === 800 && current.value.sys.pod === 'd')

// The weekday poster has a block for the date; the others put it here
const date = computed(() => (props.layout === 'weekday' ? '' : `${weekday.value} ${formattedDate.value.split(',')[0]}`))
</script>

<template>
  <header class="bauhaus-header" :class="{ 'bauhaus-header--compact': layout !== 'weekday', 'bauhaus-header--evening': evening }">
    <div class="bauhaus-header__time">
      <p class="bauhaus-header__line">
        <span v-on="pickPress">{{ greeting }}, dylan</span>
        <span>{{ date }}</span>
      </p>
      <h1 class="bauhaus-header__clock" :class="{ 'bauhaus-header__clock--long': clock.length > 4 }" v-on="timePress">{{ clock }}</h1>
    </div>
    <div class="bauhaus-header__weather">
      <template v-if="current">
        <svg v-if="clearDay" class="bauhaus-header__sun" viewBox="0 0 240 240" aria-hidden="true">
          <circle class="bauhaus-header__ring" r="232" /><circle class="bauhaus-header__ring" r="150" /><circle class="bauhaus-header__ring" r="72" />
        </svg>
        <BauhausShape v-else class="bauhaus-header__shape" :condition="current.weather[0]!" :pod="current.sys.pod" />
        <p class="bauhaus-header__outlook">
          {{ current.weather[0]!.description }}
          <template v-if="today"><br>{{ evening ? `low of ${today.low}` : `top of ${today.high}` }}</template>
        </p>
        <p class="bauhaus-header__temp">{{ Math.round(current.main.temp) }}°</p>
      </template>
    </div>
    <LayoutPicker v-model:open="picking" />
  </header>
</template>

<style scoped>
.bauhaus-header {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: minmax(0, 61fr) minmax(0, 39fr);
  height: var(--header-height, 18.75rem);
  border-bottom: var(--rule-width) solid var(--rule);
  font-weight: 600;
  line-height: 1.15;
  text-transform: lowercase;
}

.bauhaus-header--compact {
  --header-height: 15rem;
}

.bauhaus-header__time {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  padding: 1.1rem 1.5rem 1.6rem;
  border-right: var(--rule-width) solid var(--rule);
  background: var(--poster-red);
  color: var(--inverse);

  .bauhaus-header--evening & {
    background: var(--poster-blue);
  }
}

.bauhaus-header__line {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding-right: var(--chevron-space);
  font-size: clamp(1.1rem, 2.5cqw, 1.5rem);
}

/* As large as both the row's height and the column's width allow. The line
   is shorter than the digits, so they sit on the padding below. */
.bauhaus-header__clock {
  margin-left: -0.05em;
  font-size: min(27.5cqw, calc(var(--header-height, 18.75rem) * 0.9 - 1.4rem));
  font-weight: 700;
  line-height: 0.72;
  letter-spacing: -0.065em;
  white-space: nowrap;
  color: inherit;
}

.bauhaus-header__clock--long {
  font-size: min(21.5cqw, calc(var(--header-height, 18.75rem) * 0.9 - 1.4rem));
}

.bauhaus-header__weather {
  position: relative;
  overflow: hidden;
  color: var(--ink-100);

  .bauhaus-header--evening & {
    --shape-ink: var(--inverse);
    background: var(--ink-100);
    color: var(--inverse);
  }
}

.bauhaus-header__sun {
  position: absolute;
  top: 0;
  left: 0;
  height: min(80%, 25cqw);
}

.bauhaus-header__ring {
  fill: var(--poster-yellow);
  stroke: var(--rule);
  stroke-width: 3;

  &:nth-child(2) {
    fill: var(--poster-red);
  }

  &:nth-child(3) {
    fill: var(--rule);
  }
}

.bauhaus-header__shape {
  position: absolute;
  top: 1.25rem;
  left: 1rem;
  height: 58%;
}

.bauhaus-header__outlook {
  position: absolute;
  top: 1rem;
  right: 1.35rem;
  max-width: 45%;
  font-size: 1.35rem;
  text-align: right;
}

.bauhaus-header__temp {
  position: absolute;
  right: 1.35rem;
  bottom: 1.4rem;
  font-size: min(11.5cqw, 7rem);
  font-weight: 700;
  line-height: 0.72;
  letter-spacing: -0.05em;
}

/* Phones: one block above the other */
@container (width < 42rem) {
  .bauhaus-header {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 9rem;
    height: auto;
  }

  .bauhaus-header__time {
    gap: 1.75rem;
    padding: 0.9rem 1rem 1.25rem;
    border-right: 0;
    border-bottom: var(--rule-width) solid var(--rule);
  }

  .bauhaus-header__line {
    flex-wrap: wrap;
    gap: 0 1rem;
    font-size: var(--text-lg);
  }

  .bauhaus-header__clock {
    font-size: 45cqw;
  }

  .bauhaus-header__clock--long {
    font-size: 36cqw;
  }

  .bauhaus-header__outlook {
    font-size: var(--text-lg);
  }

  .bauhaus-header__temp {
    font-size: 5rem;
  }
}
</style>
