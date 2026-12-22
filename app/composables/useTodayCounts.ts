// What today still holds, for the headers (SummaryHeader, HudHeader)
export function useTodayCounts() {
  const { now } = useDateTime()
  const { emails } = storeToRefs(useEmailStore())
  const { events } = storeToRefs(useCalendarStore())

  // Read messages (an account showing its latest) don't need attention
  const emailCount = computed(() => emails.value.filter(email => email.unread).length)

  // Events still to come today, from the calendar itself. Uses the shared
  // clock so SSR and hydration agree.
  const calendarCount = computed(() => {
    const today = new Date(now.value).toLocaleDateString('en-CA')
    return (events.value ?? []).filter(event => event.allDay
      ? event.start <= today && today < event.end
      : new Date(event.start).toLocaleDateString('en-CA') <= today && new Date(event.end).getTime() > now.value).length
  })

  return { emailCount, calendarCount }
}
