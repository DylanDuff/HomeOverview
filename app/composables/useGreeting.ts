import type { LayoutKey } from '#shared/utils/layouts'

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

// The headers' words: the greeting, and one line about what's left of the
// day or what's next, for the layout showing
export function useGreeting(layout: MaybeRefOrGetter<LayoutKey>) {
  const { hour } = useDateTime()
  const { calendarCount, emailCount } = useTodayCounts()
  const today = useDayEvents(0)
  const tomorrow = useDayEvents(1)

  const greeting = computed(() => {
    if (hour.value >= 5 && hour.value < 12) return 'Good morning'
    if (hour.value >= 12 && hour.value < 17) return 'Good afternoon'
    if (hour.value >= 17 && hour.value < 21) return 'Good evening'
    return 'Good night'
  })

  // "2 events & 3 emails", '' when there's neither
  const counts = computed(() => {
    if (!calendarCount.value && !emailCount.value) return ''
    const events = calendarCount.value ? `${plural(calendarCount.value, 'event')} & ` : ''
    return events + plural(emailCount.value, 'email')
  })

  const dayLine = computed(() => {
    switch (toValue(layout)) {
      case 'weekday':
        return calendarCount.value ? `${plural(calendarCount.value, 'event')} left today.` : 'Nothing else on today.'
      case 'weekdayEvening': {
        const left = today.remaining.value.length
        return left ? `${plural(left, 'event')} tonight.` : 'Nothing else on tonight.'
      }
      case 'weekendDay': {
        const next = today.next.value
        if (next) return `Nothing booked until ${shortTime(new Date(next.start))}.`
        return today.remaining.value.length ? '' : 'Nothing booked today.'
      }
      default: {
        const first = tomorrow.timed.value[0]
        return first ? `Tomorrow starts at ${shortTime(new Date(first.start))}.` : 'Nothing on tomorrow.'
      }
    }
  })

  return { greeting, counts, dayLine }
}
