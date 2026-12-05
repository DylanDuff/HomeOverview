import type { PublishedSummary, Summary } from '#shared/types/summary'

// Content agents publish over MCP (the summary). Persisted via
// Nitro storage (the `agent` mount in nuxt.config) and pushed to dashboards
// on the live stream as soon as it's published.

async function persist<T extends object>(key: string, value: T): Promise<T> {
  await useStorage('agent').setItem(key, value)
  return value
}

export async function getPublishedSummary(): Promise<PublishedSummary | null> {
  return await useStorage('agent').getItem<PublishedSummary>('summary')
}

export async function publishSummary(summary: Summary): Promise<PublishedSummary> {
  const published = await persist('summary', { ...summary, generatedAt: new Date().toISOString() })
  publishHomeUpdate({ kind: 'summary', summary: published })
  return published
}
