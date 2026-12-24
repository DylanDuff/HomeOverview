<script setup lang="ts">
import { THEME_ICON_SHEETS } from '#build/theme-icon-sheets'
import { defaultAnchors, type GradientAnchor } from '~/composables/useTimeGradient'
import { weatherPresets, presetForCondition, useWeatherPresets, type WeatherPresetKey } from '~/composables/useWeatherPresets'
import { moonPhasePresets, moonPhaseForDate, useMoonPhase, type MoonPhaseKey } from '~/composables/useMoonPhase'
import { localHourOf, toSolarHour } from '~/composables/useSolarHour'
import { liteEffects } from '#shared/utils/effects'

const { hour: realHour, formattedDate } = useDateTime()
const { data: weather, current: currentWeather } = storeToRefs(useWeatherStore())

// Wait for the first round of data before rendering. The stores' useFetch
// calls aren't awaited where they're created, so SSR otherwise renders
// loading states while the client hydrates with data from the payload —
// Vue then keeps the server's DOM (wrong classes/styles). Capped so a slow
// Home Assistant can't stall the page; past the cap we fall back to that.
const INITIAL_DATA_TIMEOUT_MS = 3000
await Promise.race([
  Promise.all([
    useWeatherStore(), useUpdatesStore(), useEmailStore(),
    useTodosStore(), useLightsStore(), useMediaPlayerStore(), useCalendarStore(),
    useDevicesStore(), useHomePanelStore(), useSeerrStore(), useArrStore(), useLayoutStore(),
  ].map(store => store.ready())),
  new Promise(resolve => setTimeout(resolve, INITIAL_DATA_TIMEOUT_MS)),
])

// Theme, side panel page order and settings button: read from local storage on the server,
// so never worth racing. The theme attribute goes on <html> so theme blocks
// override the :root tokens, and the layout beside it so they can suit each.
const themeStore = useThemeStore()
await Promise.all([themeStore.ready(), useSidePagesStore().ready(), useSettingsButtonStore().ready()])
const { theme, details: themeDetails, backdrop, colourStyle } = storeToRefs(themeStore)
const { active: layout } = storeToRefs(useLayoutStore())
useHead({
  // style: a theme's own colours (shared/utils/themeColours.ts), over its CSS
  htmlAttrs: { 'data-theme': theme, 'data-layout': layout, 'style': colourStyle },
  // A theme's own typeface and icons (modules/solarIconCss.ts), only while
  // it's on
  link: computed(() => [themeDetails.value.font, ...THEME_ICON_SHEETS[theme.value] ?? []]
    .filter(href => href !== undefined)
    .map(href => ({ rel: 'stylesheet' as const, href }))),
})
// Background photo for themes that show one; fetched with the theme so the
// first paint has it
const backdropStore = useBackdropStore()
await backdropStore.ready()

// The dashboard is rendered here rather than by the / page (see template),
// from the first time it's shown
const route = useRoute()
const onDashboard = computed(() => route.path === '/')
const dashboardSeen = ref(onDashboard.value)
watch(onDashboard, (shown) => {
  if (shown) dashboardSeen.value = true
})

// Clock hour remapped so the scene's 6:00/18:00 anchors land on real sunrise/sunset
const solarHour = computed(() => {
  if (!weather.value) return realHour.value
  const { sunrise, sunset } = weather.value.city
  return toSolarHour(realHour.value, localHourOf(sunrise), localHourOf(sunset))
})

const weatherPreset = computed<WeatherPresetKey | null>(() => {
  const condition = currentWeather.value?.weather[0]
  return condition ? presetForCondition(condition.id) : null
})

// useState so the client hydrates with the server's value. They can differ:
// the weather store hasn't loaded during SSR, so the server renders the
// unmapped clock hour. Re-synced in onMounted, once Vue will patch the DOM —
// a mismatch during hydration would leave the SSR'd sky gradient stale.
const shaderHour = useState('shader-hour', () => solarHour.value)
const anchors = ref<GradientAnchor[]>(defaultAnchors.map(a => ({ ...a })))
const starSettings = reactive({ opacityMult: 1.0, twinkleSpeed: 2.0, sizeScale: 1.0 })
const cloudSettings = reactive({ opacity: 0.60, coverage: 0.18, speed: 0.8, scale: 1.0, altoOpacity: 0.00, stratusOpacity: 0.00, sunOpacity: 0.92 })
const sunSettings = reactive({ size: 0.60, glow: 0.85, rays: 0.03, halo: 0.26, flare: 0.00 })
const moonSettings = reactive({ phase: 0.5, opacity: 1.0 })

const { applyPreset, dispose: disposePresets } = useWeatherPresets(cloudSettings)
const { applyPhase, dispose: disposeMoon } = useMoonPhase(moonSettings)

// Plain object for Tweakpane binding — not reactive itself
const timeControl = { override: false, hour: solarHour.value }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pane: any = null

// Keep shaderHour in sync with real time when Tweakpane isn't overriding
watch(solarHour, (h) => {
  if (!timeControl.override) {
    timeControl.hour = h
    shaderHour.value = h
    pane?.refresh()
  }
})

watch(weatherPreset, (key) => {
  if (key) applyPreset(key)
})

// Recalculated daily; the phase barely moves within a day
watch(formattedDate, () => {
  moonSettings.phase = moonPhaseForDate(new Date())
})

// Scene debug panel (Tweakpane): a per-device setting (Settings > Advanced)
const settings = useSettingsStore()
const { debugPanel, effects } = storeToRefs(settings)

async function openDebugPane() {
  if (pane) return
  const { Pane } = await import('tweakpane')
  if (pane || !debugPanel.value) return
  pane = new Pane({ title: 'Debug' }) as typeof pane

  function syncShader() {
    if (!timeControl.override) timeControl.hour = solarHour.value
    shaderHour.value = timeControl.hour
    pane!.refresh()
  }

  const timeFolder = pane!.addFolder({ title: 'Time' })
  timeFolder.addBinding(timeControl, 'override', { label: 'Override' })
  timeFolder.addBinding(timeControl, 'hour', { label: 'Hour', min: 0, max: 24, step: 0.05 })

  const anchorsFolder = pane!.addFolder({ title: 'Anchors', expanded: false })
  for (const anchor of anchors.value) {
    const f = anchorsFolder.addFolder({ title: `${anchor.label} (${anchor.hour}:00)`, expanded: false })
    f.addBinding(anchor, 'top', { label: 'Top' })
    f.addBinding(anchor, 'mid', { label: 'Mid' })
    f.addBinding(anchor, 'bottom', { label: 'Bottom' })
  }

  const starsFolder = pane!.addFolder({ title: 'Stars', expanded: false })
  starsFolder.addBinding(starSettings, 'opacityMult', { label: 'Opacity', min: 0, max: 1, step: 0.01 })
  starsFolder.addBinding(starSettings, 'twinkleSpeed', { label: 'Twinkle', min: 0, max: 8, step: 0.1 })
  starsFolder.addBinding(starSettings, 'sizeScale', { label: 'Scale', min: 0.1, max: 5, step: 0.05 })

  const weatherPresetState = { current: weatherPreset.value ?? 'sunny' }
  const weatherFolder = pane!.addFolder({ title: 'Weather' })
  weatherFolder.addBinding(weatherPresetState, 'current', {
    label: 'Condition',
    options: Object.fromEntries(
      Object.entries(weatherPresets).map(([key, p]) => [p.label, key]),
    ),
  }).on('change', ({ value }: { value: WeatherPresetKey }) => applyPreset(value))

  const sunFolder = weatherFolder.addFolder({ title: 'Sun', expanded: true })
  sunFolder.addBinding(cloudSettings, 'sunOpacity', { label: 'Opacity',  min: 0,   max: 1,   step: 0.01 })
  sunFolder.addBinding(sunSettings,   'size',       { label: 'Size',     min: 0.2, max: 3.0, step: 0.01 })
  sunFolder.addBinding(sunSettings,   'glow',       { label: 'Glow',     min: 0,   max: 3.0, step: 0.01 })
  sunFolder.addBinding(sunSettings,   'rays',       { label: 'Rays',     min: 0,   max: 3.0, step: 0.01 })
  sunFolder.addBinding(sunSettings,   'halo',       { label: 'Halo',     min: 0,   max: 3.0, step: 0.01 })
  sunFolder.addBinding(sunSettings,   'flare',      { label: 'Flare',    min: 0,   max: 3.0, step: 0.01 })

  const cloudsFolder = weatherFolder.addFolder({ title: 'Clouds', expanded: false })
  cloudsFolder.addBinding(cloudSettings, 'opacity',        { label: 'Opacity',  min: 0,   max: 1, step: 0.01 })
  cloudsFolder.addBinding(cloudSettings, 'coverage',       { label: 'Coverage', min: 0,   max: 1, step: 0.01 })
  cloudsFolder.addBinding(cloudSettings, 'speed',          { label: 'Speed',    min: 0,   max: 4, step: 0.05 })
  cloudsFolder.addBinding(cloudSettings, 'scale',          { label: 'Scale',    min: 0.3, max: 3, step: 0.05 })
  cloudsFolder.addBinding(cloudSettings, 'altoOpacity',    { label: 'Alto',     min: 0,   max: 1, step: 0.01 })
  cloudsFolder.addBinding(cloudSettings, 'stratusOpacity', { label: 'Stratus',  min: 0,   max: 1, step: 0.01 })

  const moonPhaseState = { current: 'full' as MoonPhaseKey }
  const moonFolder = pane!.addFolder({ title: 'Moon' })
  moonFolder.addBinding(moonPhaseState, 'current', {
    label: 'Phase',
    options: Object.fromEntries(
      Object.entries(moonPhasePresets).map(([key, p]) => [p.label, key]),
    ),
  }).on('change', ({ value }: { value: MoonPhaseKey }) => applyPhase(value))
  moonFolder.addBinding(moonSettings, 'phase',   { label: 'Phase %', min: 0, max: 1, step: 0.01 })
  moonFolder.addBinding(moonSettings, 'opacity', { label: 'Opacity', min: 0, max: 1, step: 0.01 })

  pane!.on('change', syncShader)
  syncShader()
}

// Closing hands the sky back to real time
function closeDebugPane() {
  pane?.dispose()
  pane = null
  timeControl.override = false
  timeControl.hour = solarHour.value
  shaderHour.value = solarHour.value
}

onMounted(() => {
  // Saved per-device settings. Here rather than in a page so they load
  // whichever route the app starts on. Children mount first, but nothing
  // they do in onMounted depends on the saved values (index.vue only
  // enables its transitions a couple of frames later).
  settings.load()

  shaderHour.value = solarHour.value
  timeControl.hour = solarHour.value
  if (weatherPreset.value) applyPreset(weatherPreset.value, true)
  moonSettings.phase = moonPhaseForDate(new Date())

  watch(debugPanel, open => (open ? openDebugPane() : closeDebugPane()), { immediate: true })
  // Load and run Settings' code while idle, so the first tap into it
  // doesn't wait on fetching and compiling its chunk (the dashboard ships
  // with the app itself, above)
  onNuxtReady(() => {
    void preloadRouteComponents('/settings')
  })
  // Performance mode. The head script (nuxt.config) set data-lite before
  // first paint; this keeps it in step when the setting changes
  const onFrame = useKiosk().available
  watch(effects, (mode) => {
    document.documentElement.toggleAttribute('data-lite', liteEffects(mode, onFrame))
  }, { immediate: true })
})

onBeforeUnmount(() => {
  closeDebugPane()
  disposePresets()
  disposeMoon()
})
</script>

<template>
  <SceneBackground
    v-if="backdrop === 'sky'"
    :hour="shaderHour"
    :anchors="anchors"
    :star-settings="starSettings"
    :cloud-settings="cloudSettings"
    :sun-settings="sunSettings"
    :moon-settings="moonSettings"
  />
  <PhotoBackdrop v-if="backdrop === 'photo'" />
  <ThemePart name="decor" />
  <!-- The dashboard lives outside NuxtPage: once shown it stays rendered,
       hidden (DashboardPage `shown`) while another page is open, so the
       way back costs no rebuild or relayout. Settings (component name
       "[[section]]") is kept alive the usual way. Set here, not in
       definePageMeta: Nuxt reads keepalive from the page being entered. -->
  <DashboardPage v-if="dashboardSeen" :shown="onDashboard" />
  <NuxtPage :keepalive="{ include: ['[[section]]'] }" />
  <EmailReader />
  <!-- After EmailReader so a link tapped in an email opens on top -->
  <LinkPopover />
</template>
