export function cached(
  handler: Parameters<typeof defineCachedEventHandler>[0],
  ttl: number,
) {
  return defineCachedEventHandler(handler, {
    maxAge: ttl,
    getKey: (event) => event.path,
  })
}
