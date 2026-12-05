// "12m ago" relative to a given clock. Pass useDateTime().now, not
// Date.now(), so SSR and hydration render the same text.
// compact drops the " ago" ("12m", "now") for tight rows like the inbox.
export function timeAgo(iso: string | undefined, now: number, { compact = false } = {}): string {
  if (!iso) return ''
  const mins = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000))
  if (mins < 1) return compact ? 'now' : 'just now'
  const suffix = compact ? '' : ' ago'
  if (mins < 60) return `${mins}m${suffix}`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h${suffix}`
  return `${Math.floor(hrs / 24)}d${suffix}`
}
