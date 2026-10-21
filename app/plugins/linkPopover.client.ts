// Kiosk: any external link opens in the in-app popover instead of navigating
// away. Captures at the document level so every <a>, current or future, is
// covered without per-component wiring. Opt a link out with data-no-popover.
export default defineNuxtPlugin(() => {
  const { open } = useLinkPopover()

  document.addEventListener('click', (event) => {
    // Leave modified clicks (new tab etc.) alone for desktop debugging
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

    const anchor = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]')
    if (!anchor || anchor.hasAttribute('download') || 'noPopover' in anchor.dataset) return

    const url = new URL(anchor.href, location.href)
    if (!['http:', 'https:'].includes(url.protocol) || url.origin === location.origin) return

    event.preventDefault()
    open(url.href)
  }, true)
})
