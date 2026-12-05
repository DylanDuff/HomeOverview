<script setup lang="ts">
import { ARR_DETAILS, ARR_SERVICES, type ArrService } from '#shared/types/arr'
import type { SeerrConfigView } from '#shared/types/seerr'
import type { SolarIconName } from '~/utils/solarIcons'

// Settings page section: the servers behind the side panel's Media page.
// Seerr (requests to approve), Sonarr (TV) and Radarr (movies), each
// optional; the page shows once any is set up. Keys are encrypted on the
// server (like IMAP passwords) and never sent back. Docs: docs/arr.md,
// docs/seerr.md.

// Shares its request with SettingsServiceServer's (same key)
const { data: seerrConfig } = useFetch<SeerrConfigView>('/api/seerr/config', { key: 'config:/api/seerr/config' })
const seerr = useSeerrStore()
const arr = useArrStore()
const { now } = useDateTime()

function plural(count: number, one: string, many: string): string {
  return count === 1 ? `1 ${one}` : `${count === 0 ? 'No' : count} ${many}`
}

// The last check's result, or why it failed
function checked(error: string | null | undefined, checkedAt: string | null | undefined, summary: string) {
  if (error) return { error: true, text: error }
  if (!checkedAt) return { error: false, text: 'Checking…' }
  return { error: false, text: `${summary}, checked ${timeAgo(checkedAt, now.value)}` }
}

const seerrStatus = computed(() => checked(seerr.data?.error, seerr.data?.checkedAt, `${plural(seerr.requests.length, 'request', 'requests')} waiting`))

function arrStatus(service: ArrService) {
  const status = arr.data?.services[service]
  const downloading = arr.data?.downloads.filter(item => item.service === service).length ?? 0
  return checked(status?.error, status?.checkedAt, `${plural(downloading, 'download', 'downloads')}`)
}

const ARR_TEXT: Record<ArrService, { description: string, icon: SolarIconName }> = {
  sonarr: { description: 'TV: downloads, episodes airing this week, and what was added lately.', icon: 'tv' },
  radarr: { description: 'Movies: downloads, releases this week, and what was added lately.', icon: 'videocamera-record' },
}

const arrServers = ARR_SERVICES.map((service) => {
  const { label, port } = ARR_DETAILS[service]
  return {
    service,
    props: {
      label,
      endpoint: `/api/arr/${service}/config`,
      placeholder: `http://192.168.1.20:${port}`,
      keyHint: `In ${label}: Settings > General > API Key.`,
      ...ARR_TEXT[service],
    },
  }
})
</script>

<template>
  <SettingsGroup
    v-if="seerrConfig && !seerrConfig.keyConfigured"
    title="Setup needed"
    description="API keys are encrypted with a key that only the server knows (the same one email uses). Add NUXT_EMAIL_KEY to the server's .env (openssl rand -hex 32 makes one), restart it, then come back here."
  />

  <p class="media-settings__intro">Shared by every screen in the house. The Media page shows once any of these is set up.</p>

  <SettingsServiceServer
    label="Seerr"
    endpoint="/api/seerr/config"
    icon="clapperboard-play"
    description="Requests waiting for approval, approved or declined from the Media page."
    placeholder="http://192.168.1.20:5055"
    key-hint="In Seerr: Settings > General > API Key."
    :status="seerrStatus"
    @changed="refreshNuxtData('seerr')"
  />

  <SettingsServiceServer
    v-for="server in arrServers"
    :key="server.service"
    v-bind="server.props"
    :status="arrStatus(server.service)"
    @changed="refreshNuxtData('arr')"
  />
</template>

<style scoped>
.media-settings__intro {
  font-size: var(--text-sm);
  color: var(--ink-50);
}
</style>
