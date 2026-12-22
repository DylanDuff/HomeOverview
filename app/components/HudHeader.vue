<script setup lang="ts">
import type { CalendarEvent } from '#shared/types/home'
import type { ThemePartProps } from '~/utils/themeParts'

// The HUD theme's header, in place of SummaryHeader (utils/themeParts.ts): one
// framed instrument. The clock is the only large type; everything else is
// small label and value rows in cells that share their borders. Live facts
// only. docs/themes.md#hud.
interface Reading {
  label: string
  value: string
}

const props = defineProps<ThemePartProps>()

// An event this close turns its row into the solid bar
const SOON_MS = 60 * 60 * 1000
const METRES_PER_SECOND_TO_KMH = 3.6

const { now, weekday, formattedTime, formattedDate } = useDateTime()
const { calendarCount, emailCount } = useTodayCounts()
const { data: weather } = storeToRefs(useWeatherStore())
const { current, today } = useForecast()
const { events } = storeToRefs(useCalendarStore())
const { lists } = storeToRefs(useTodosStore())
const lightsStore = useLightsStore()
const { lights } = storeToRefs(lightsStore)

// Long press dims the screen, as on the default header
const { dim } = useScreenDim()
const timePress = useLongPress({ onTap: () => {}, onLongPress: dim })

// "1:42pm" as its large and small parts
const clock = computed(() => formattedTime.value.slice(0, -2))
const meridiem = computed(() => formattedTime.value.slice(-2))

// Long-press the date to pick another layout by hand (LayoutPicker)
const picking = ref(false)
const datePress = useLongPress({ onTap: () => {}, onLongPress: () => { picking.value = true } })

// Every layout but the weekday one counts no email and leads with its own
// section, so only the clock, weather and next event stay
const compact = computed(() => props.layout !== 'weekday')

const nextEvent = computed(() => (events.value ?? [])
  .filter(event => !event.allDay && eventStart(event) > now.value)
  .reduce<CalendarEvent | null>((soonest, event) => (soonest && eventStart(soonest) <= eventStart(event) ? soonest : event), null))
const soon = computed(() => nextEvent.value !== null && eventStart(nextEvent.value) - now.value <= SOON_MS)

const readings = computed<Reading[]>(() => {
  const lightsOn = (lights.value ?? []).filter(light => lightsStore.effectiveState(light)).length
  const openItems = (lists.value ?? []).flatMap(list => list.items).filter(item => item.status === 'needs_action').length
  return [
    { label: 'Left today', value: `${calendarCount.value} ${calendarCount.value === 1 ? 'event' : 'events'}` },
    { label: 'Unread mail', value: String(emailCount.value) },
    { label: 'To do', value: `${openItems} open` },
    { label: 'Lights', value: `${lightsOn} of ${lights.value?.length ?? 0} on` },
  ]
})

const cells = computed<Reading[]>(() => {
  if (!weather.value || !current.value) return []
  const { sunrise, sunset } = weather.value.city
  const { main, wind } = current.value
  return [
    { label: 'Sunrise', value: shortTime(new Date(sunrise * 1000)) },
    { label: 'Sunset', value: shortTime(new Date(sunset * 1000)) },
    { label: 'Feels', value: `${Math.round(main.feels_like)}°` },
    { label: 'Humidity', value: `${main.humidity}%` },
    { label: 'Wind', value: `${Math.round(wind.speed * METRES_PER_SECOND_TO_KMH)}km/h` },
  ]
})
</script>

<template>
  <section class="hud-header" :class="{ 'hud-header--compact': compact }">
    <div class="hud-header__top">
      <div class="hud-header__time">
        <span class="hud-header__date" v-on="datePress">{{ weekday }} <span class="hud-header__label">{{ formattedDate }}</span></span>
        <h1 class="hud-header__clock" v-on="timePress">{{ clock }}<span class="hud-header__meridiem">{{ meridiem }}</span></h1>
      </div>
      <div v-if="current" class="hud-header__weather">
        <span>{{ current.weather[0]!.description }}</span>
        <span class="hud-header__temp">{{ Math.round(current.main.temp) }}°</span>
        <span v-if="today" class="hud-header__label">Max {{ today.high }}° Min {{ today.low }}°</span>
      </div>
    </div>

    <div class="hud-header__tables">
      <dl class="hud-header__readings">
        <div class="hud-header__row">
          <dt class="hud-header__label">Next event:</dt>
          <dd class="hud-header__value" :class="{ 'hud-header__value--soon': soon }">
            <span class="hud-header__event">{{ nextEvent?.title ?? 'None' }}</span>
            <span v-if="nextEvent" class="hud-header__countdown">{{ startsIn(eventStart(nextEvent), now) }}</span>
          </dd>
        </div>
        <div v-for="reading in (compact ? [] : readings)" :key="reading.label" class="hud-header__row">
          <dt class="hud-header__label">{{ reading.label }}:</dt>
          <dd class="hud-header__value">{{ reading.value }}</dd>
        </div>
      </dl>
      <HudForecast v-if="!compact" />
    </div>

    <dl v-if="!compact && cells.length" class="hud-header__cells">
      <div v-for="cell in cells" :key="cell.label" class="hud-header__cell">
        <dt class="hud-header__label">{{ cell.label }}:</dt>
        <dd class="hud-header__value">{{ cell.value }}</dd>
      </div>
    </dl>
    <LayoutPicker v-model:open="picking" />
  </section>
</template>

<style scoped>
.hud-header {
  flex-shrink: 0;
  border: 1px solid var(--hud-line);
  font-size: var(--text-base);
  color: var(--ink-100);
}

.hud-header dl,
.hud-header dd {
  margin: 0;
}

.hud-header__top {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1rem;
}

.hud-header__time,
.hud-header__weather {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.hud-header__weather {
  align-items: flex-end;
  text-align: right;
}

.hud-header__label {
  color: var(--ink-50);
}

.hud-header__clock,
.hud-header__temp {
  font-family: var(--font-display);
  font-weight: 400;
  letter-spacing: -0.03em;
}

/* Padded out to a comfortable long press, without moving anything. Above
   the clock, whose glyph boxes overhang its line and would take the press */
.hud-header__date {
  position: relative;
  z-index: 1;
  margin: -0.75rem 0;
  padding: 0.75rem 0;
}

/* The one large thing on the page */
.hud-header__clock {
  /* Undo the digit's own space, to line up with the date */
  margin: 0.75rem 0 0 -0.04em;
  font-size: clamp(5.5rem, 17cqw, 11rem);
  line-height: 0.8;
  color: var(--ink-100);
}

.hud-header__meridiem {
  margin-left: 0.12em;
  font-size: 0.24em;
  letter-spacing: 0;
}

.hud-header__temp {
  margin: auto 0 0.4rem;
  font-size: 3.5rem;
  line-height: 0.8;
}

.hud-header__tables {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-top: 1px solid var(--hud-line);
}

.hud-header__readings {
  padding: 0.6rem 0;
  border-right: 1px solid var(--hud-line);
}

.hud-header__row {
  display: grid;
  grid-template-columns: 9.5rem minmax(0, 1fr);
  align-items: center;
  height: 1.75rem;
  padding-left: 1rem;
}

.hud-header__value {
  display: flex;
  align-items: center;
  gap: 1rem;
  min-width: 0;
  white-space: nowrap;
}

.hud-header__event {
  overflow: hidden;
  text-overflow: ellipsis;
}

.hud-header__countdown {
  flex-shrink: 0;
  margin-left: auto;
  padding-right: 0.75rem;
}

/* A solid bar with a pointer at its label, running to the table's edge */
.hud-header__value--soon {
  height: 100%;
  margin-left: -1.1rem !important;
  padding-left: 1.1rem;
  background: rgb(var(--hud-active-rgb));
  color: var(--inverse);
  font-weight: 600;
  clip-path: polygon(0.6rem 0, 100% 0, 100% 100%, 0.6rem 100%, 0 50%);
}

.hud-header__cells {
  display: grid;
  grid-auto-columns: auto;
  grid-auto-flow: column;
  border-top: 1px solid var(--hud-line);
  font-size: var(--text-xs);
}

.hud-header__cell {
  display: flex;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.45rem 0.5rem;
  white-space: nowrap;

  & + & {
    border-left: 1px solid var(--hud-line);
  }
}

/* The layouts that lead with their own section */
.hud-header--compact {
  .hud-header__clock {
    font-size: clamp(5.5rem, 11cqw, 7.5rem);
  }

  .hud-header__tables {
    grid-template-columns: minmax(0, 1fr);
  }

  .hud-header__readings {
    padding: 0;
    border: 0;
  }

  .hud-header__row {
    height: 2.25rem;
  }
}

/* Phones, or a narrow column: stacked. The foot's extras go, so the
   updates below start sooner */
@container (width < 42rem) {
  .hud-header__top {
    flex-direction: column;
  }

  .hud-header__weather {
    flex-direction: row;
    align-items: baseline;
    gap: 0.75rem;
    white-space: nowrap;
  }

  .hud-header__temp {
    order: -1;
    margin: 0;
    font-size: 2rem;
  }

  .hud-header__tables {
    grid-template-columns: minmax(0, 1fr);
  }

  .hud-header__readings {
    border-right: 0;
    border-bottom: 1px solid var(--hud-line);
  }

  .hud-header__row {
    grid-template-columns: 8rem minmax(0, 1fr);
    padding-left: 0.75rem;
  }

  .hud-header__top {
    padding: 0.75rem;
  }

  .hud-header__cells {
    display: none;
  }
}
</style>
