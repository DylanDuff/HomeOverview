// Kiosk: any external link opens in the in-app popover instead of navigating
// away. Captures at the document level so every <a>, current or future, is
// covered without per-component wiring. Opt a link out with data-no-popover.
// A finger landing on such a link starts loading its preview
// (useLinkPopover's prefetch), so the dialog fills sooner.
export default defineNuxtPlugin(() => {
  const { open, prefetch } = useLinkPopover()

  // The URL the popover would open for this event, if any
  function popoverUrl(event: MouseEvent): string | null {
    // Leave modified clicks (new tab etc.) alone for desktop debugging
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null

    const anchor = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]')
    if (!anchor || anchor.hasAttribute('download') || 'noPopover' in anchor.dataset) return null

    const url = new URL(anchor.href, location.href)
    if (!['http:', 'https:'].includes(url.protocol) || url.origin === location.origin) return null
    return url.href
  }

  document.addEventListener('pointerdown', (event) => {
    const href = popoverUrl(event)
    if (href) prefetch(href)
  }, { capture: true, passive: true })

  document.addEventListener('click', (event) => {
    const href = popoverUrl(event)
    if (!href) return
    event.preventDefault()
    open(href)
  }, true)
})
