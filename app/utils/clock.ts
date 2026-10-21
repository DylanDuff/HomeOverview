// Local wall-clock helpers for "HH:MM" settings (sleep/wake times).

// Epoch ms of the next occurrence of "HH:MM" local time
export function nextOccurrence(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  const next = new Date()
  next.setHours(hours!, minutes!, 0, 0)
  if (next.getTime() <= Date.now()) next.setDate(next.getDate() + 1)
  return next.getTime()
}

// Current local time as "HH:MM"
export function currentTime(): string {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

// "06:30" → "6:30 am"
export function formatClockTime(time: string): string {
  const [hours, minutes] = time.split(':').map(Number)
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })
}
