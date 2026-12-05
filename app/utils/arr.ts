import type { ArrDownload, ArrRelease, ArrUpcoming } from '#shared/types/arr'

// Status lines for Sonarr / Radarr rows on the Media page. `now` is
// useDateTime().now so SSR and hydration agree.

function percent(progress: number): string {
  return `${Math.floor(progress * 100)}%`
}

// "12m left", "2h 5m left", null when unknown or past
function timeLeft(eta: string | null, now: number): string | null {
  if (!eta) return null
  const mins = Math.round((Date.parse(eta) - now) / 60_000)
  if (!(mins > 0)) return null
  if (mins < 60) return `${mins}m left`
  const hours = Math.floor(mins / 60)
  if (hours >= 24) return `${Math.round(hours / 24)}d left`
  return mins % 60 ? `${hours}h ${mins % 60}m left` : `${hours}h left`
}

export function downloadMeta(item: ArrDownload, now: number): string {
  switch (item.state) {
    case 'downloading': return [percent(item.progress), timeLeft(item.eta, now)].filter(Boolean).join(' · ')
    case 'paused': return `Paused at ${percent(item.progress)}`
    case 'queued': return 'Queued'
    case 'importing': return 'Importing'
    default: return item.message ?? 'Needs attention'
  }
}

// Whether the row's bar shows
export function hasProgress(item: ArrDownload): boolean {
  return item.state === 'downloading' || item.state === 'paused'
}

const RELEASE_LABELS: Record<Exclude<ArrRelease, 'airs'>, string> = {
  cinemas: 'In cinemas',
  digital: 'Digital release',
  physical: 'On disc',
}

const pad = (value: number) => String(value).padStart(2, '0')

// "Airs 8pm today", "In cinemas Fri", "Digital release 12 Dec"
export function upcomingMeta(item: ArrUpcoming): string {
  let when: string
  if (item.release === 'airs') {
    const date = new Date(item.date)
    when = `Airs ${whenLabel(`${date.toLocaleDateString('en-CA')}T${pad(date.getHours())}:${pad(date.getMinutes())}`)}`
  }
  else {
    // Radarr's release dates are whole days at midnight UTC
    when = `${RELEASE_LABELS[item.release]} ${relativeDayLabel(item.date.slice(0, 10))}`
  }
  return item.downloaded ? `${when} · Downloaded` : when
}
