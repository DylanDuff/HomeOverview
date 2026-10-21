export function useLinkPopover() {
  const url = useState<string | null>('link-popover-url', () => null)

  return {
    url: readonly(url),
    open: (href: string) => { url.value = href },
    close: () => { url.value = null },
  }
}
