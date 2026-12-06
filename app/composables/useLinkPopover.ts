import type { LinkPreview } from '#shared/types/linkPreview'

// The external link open in LinkPopover (plugins/linkPopover.client.ts).
//
// `prefetch` starts loading a link's preview when a finger lands on it, so
// the server's fetch of the page overlaps the rest of the tap, like
// EmailReader's bodies. A prefetch is used by the open that follows it and
// then dropped, so every open still shows the page as it is now; one that
// isn't opened within PREFETCH_TTL_MS is dropped unused.
const PREFETCH_TTL_MS = 10_000
const prefetched = new Map<string, Promise<LinkPreview>>()

function fetchPreview(href: string) {
  return $fetch<LinkPreview>('/api/preview', { query: { url: href } })
}

function prefetch(href: string) {
  if (prefetched.has(href)) return
  const preview = fetchPreview(href)
  preview.catch(() => {})
  prefetched.set(href, preview)
  setTimeout(() => {
    if (prefetched.get(href) === preview) prefetched.delete(href)
  }, PREFETCH_TTL_MS)
}

function loadPreview(href: string) {
  const preview = prefetched.get(href) ?? fetchPreview(href)
  prefetched.delete(href)
  return preview
}

export function useLinkPopover() {
  const url = useState<string | null>('link-popover-url', () => null)

  return {
    url: readonly(url),
    open: (href: string) => { url.value = href },
    close: () => { url.value = null },
    prefetch,
    loadPreview,
  }
}
