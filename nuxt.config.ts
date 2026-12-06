import { execSync } from 'node:child_process'
import tailwindcss from '@tailwindcss/vite'
import { resolveModule } from 'nuxt/kit'
import { THEMES } from './shared/types/theme'
import { liteEffects, SETTINGS_STORAGE_KEY } from './shared/utils/effects'

// Pinia's export map sends node + production to dist/pinia.prod.cjs. The SSR
// build inlines that, Rollup turns its require('vue') into a default import
// Vue doesn't have, and every page 500s. Pin all builds to the ESM entry (what
// dev and the client already use). Plain Node conditions resolve to it; we go
// via @pinia/nuxt because pnpm doesn't hoist pinia to the root.
const piniaNuxtEntry = resolveModule('@pinia/nuxt', { url: new URL(import.meta.url) })
const piniaEsmEntry = resolveModule('pinia', { url: new URL(`file://${piniaNuxtEntry}`) })

// The wall frame's WebView is Chrome 106. It lacks CSS nesting (112),
// color-mix() (111) and oklch() (111); Lightning CSS lowers all three, in
// both dev and build, so nested rules in SFC styles aren't silently dropped.
const FRAME_CHROME_VERSION = 106

// Phones and tablets (iOS WebKit) are targeted too, so Lightning CSS keeps
// the -webkit- prefixes they still need. With Chrome alone it strips
// -webkit-user-select, and long presses on iOS select text again.
const IOS_SAFARI_VERSION = 16

// Which build this is, shown in Settings (BuildStamp). Coolify passes the
// commit as SOURCE_COMMIT; elsewhere it comes from git, if there is one.
function buildCommit(): string {
  const fromEnv = process.env.SOURCE_COMMIT || process.env.GIT_COMMIT
  if (fromEnv) return fromEnv.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  }
  catch {
    return 'unknown'
  }
}
const BUILD = { commit: buildCommit(), builtAt: new Date().toISOString() }

export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  // solarIconCss (modules/): every icon's CSS in the page's stylesheet.
  // Before @nuxt/icon, which reads its serverKnownCssClasses hook at setup
  modules: ['@pinia/nuxt', '~~/modules/solarIconCss', '@nuxt/icon'],
  icon: {
    // Served from the locally installed @iconify-json/solar package, so the
    // wall display never needs internet access for icons
    serverBundle: { collections: ['solar'] },
  },
  imports: {
    dirs: ['app/stores'],
  },
  runtimeConfig: {
    handoffToken: '',
    haToken: '',
    openWeatherKey: '',
    // /mcp auth (server/utils/mcpAuth.ts): LAN bearer token, and/or
    // Cloudflare Access (team domain + the Access app's AUD tag). With none
    // set, /mcp is disabled.
    mcpToken: '',
    cfAccessTeamDomain: '',
    cfAccessAud: '',
    // Encrypts saved IMAP passwords and the Seerr / Sonarr / Radarr API keys
    // (server/utils/secretBox.ts, docs/email.md, docs/seerr.md, docs/arr.md).
    // Settings > Email can't add accounts until NUXT_EMAIL_KEY is set.
    emailKey: '',
    // Home Assistant MQTT bridge (server/utils/mqttBridge.ts, docs/mqtt.md).
    // Off while url is empty. NUXT_MQTT_URL, NUXT_MQTT_USERNAME, …
    mqtt: {
      url: '',
      username: '',
      password: '',
      discoveryPrefix: 'homeassistant',
      baseTopic: 'homeview',
    },
    public: {
      // The server's build: sent to the page in the payload, so the page can
      // tell when it's older than the server (BuildStamp)
      build: BUILD,
    },
  },
  nitro: {
    // docs/summary-format.md doubles as the MCP set_summary instructions
    serverAssets: [{ baseName: 'docs', dir: '../docs' }],
    storage: {
      // Agent-published summary and emails. Mount .data as a persistent
      // volume in Coolify or it's lost on redeploy. Swap the driver (redis,
      // db0…) here without touching code.
      agent: { driver: 'fs', base: './.data/agent' },
      // Household settings shared by every device (news feeds, email
      // accounts with their passwords encrypted)
      config: { driver: 'fs', base: './.data/config' },
      // Uploaded background photo (Settings > Appearance)
      backdrop: { driver: 'fs', base: './.data/backdrop' },
    },
  },
  alias: {
    pinia: piniaEsmEntry,
  },
  devtools: { enabled: true },
  app: {
    head: {
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Figtree:ital,wght@0,300..900;1,300..900&display=swap',
        },
      ],
      // Flags the wall frame (data-frame, layout) and the lightweight
      // effects path (data-lite, no backdrop blur) for CSS before first
      // paint, so neither flashes. The kiosk injects window.HomeHQ before
      // page scripts run. Its user agent is a generic Android WebView one,
      // so the bridge is the reliable signal. data-lite follows this
      // device's performance mode (shared/utils/effects.ts); app.vue keeps
      // it in step when the setting changes.
      script: [
        {
          key: 'frame-flag',
          innerHTML: [
            '(function(){var root=document.documentElement,frame=Boolean(window.HomeHQ),mode;',
            `try{mode=JSON.parse(localStorage.getItem(${JSON.stringify(SETTINGS_STORAGE_KEY)})).effects}catch(e){}`,
            "if(frame)root.setAttribute('data-frame','');",
            `if((${liteEffects.toString()})(mode,frame))root.setAttribute('data-lite','')})()`,
          ].join(''),
        },
      ],
    },
  },
  // Themes override main.css tokens, so they load after it
  css: [
    '~/assets/css/main.css',
    // One file per theme (app/assets/css/themes/<id>.css); Sky is main.css
    ...THEMES.filter(theme => theme !== 'default').map(theme => `~/assets/css/themes/${theme}.css`),
  ],
  vite: {
    plugins: [tailwindcss()],
    // The page's own build, baked into the bundle (BuildStamp)
    define: {
      __PAGE_BUILD__: JSON.stringify(BUILD.commit),
    },
    css: {
      transformer: 'lightningcss',
      lightningcss: {
        targets: {
          chrome: FRAME_CHROME_VERSION << 16,
          safari: IOS_SAFARI_VERSION << 16,
          ios_saf: IOS_SAFARI_VERSION << 16,
        },
      },
    },
    build: {
      target: [`chrome${FRAME_CHROME_VERSION}`],
      // The CSS minifier takes its targets from here, not css.lightningcss
      cssTarget: [`chrome${FRAME_CHROME_VERSION}`, `safari${IOS_SAFARI_VERSION}`, `ios${IOS_SAFARI_VERSION}`],
      cssMinify: 'lightningcss',
    },
  },
})
