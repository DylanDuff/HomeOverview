// "12m ago" relative to a given clock. Pass useDateTime().now, not
// Date.now(), so SSR and hydration render the same text.
export function timeAgo(iso: string | undefined, now: number): string {
  if (!iso) return ''
  const mins = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}
