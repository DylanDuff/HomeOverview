export const HA_BASE = 'http://home-assistant.thinky:8123'

export function haFetch<T>(path: string, options: Parameters<typeof $fetch>[1] = {}): Promise<T> {
  const config = useRuntimeConfig()
  return $fetch<T>(`${HA_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${config.haToken}`,
      ...(options.headers as Record<string, string>),
    },
  })
}
