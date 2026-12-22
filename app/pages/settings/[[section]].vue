<script setup lang="ts">
import type { Component } from 'vue'
import type { SolarIconName } from '~/utils/solarIcons'

// Full-screen settings: section list on the left, the chosen section on the
// right. /settings opens the first section, /settings/<key> a given one.
// Adding a section = one component in components/settings/ plus one entry
// here. Docs: docs/settings.md.
interface SettingsSection {
  key: string
  label: string
  icon: SolarIconName
  description: string
  component: Component | string
}

const SECTIONS: SettingsSection[] = [
  { key: 'appearance', label: 'Appearance', icon: 'pallete-2', description: 'Theme, background photo, the side panel and performance mode.', component: resolveComponent('SettingsAppearance') },
  { key: 'home-panel', label: 'Home panel', icon: 'home-2', description: 'The Home Assistant devices on the side panel\'s Home page.', component: resolveComponent('SettingsHomePanel') },
  { key: 'panel-pages', label: 'Panel pages', icon: 'posts-carousel-horizontal', description: 'The order of the side panel\'s pages.', component: resolveComponent('SettingsPanelPages') },
  { key: 'layouts', label: 'Layouts', icon: 'clock-circle', description: 'When each dashboard layout shows, days off and holiday mode.', component: resolveComponent('SettingsLayouts') },
  { key: 'calendars', label: 'Calendars', icon: 'calendar', description: 'Which Home Assistant calendars the dashboard shows.', component: resolveComponent('SettingsCalendars') },
  { key: 'email', label: 'Email', icon: 'letter', description: 'The email accounts behind the Email page.', component: resolveComponent('SettingsEmail') },
  { key: 'media', label: 'Media', icon: 'clapperboard-play', description: 'Seerr, Sonarr and Radarr, behind the Media page.', component: resolveComponent('SettingsMedia') },
  { key: 'news', label: 'News', icon: 'feed', description: 'The feeds behind the News section.', component: resolveComponent('SettingsNewsFeeds') },
  { key: 'screen', label: 'Screen', icon: 'monitor', description: 'Brightness, overnight sleep and dimming on the wall frame.', component: resolveComponent('SettingsScreen') },
  { key: 'advanced', label: 'Advanced', icon: 'settings', description: 'Refreshing data and tuning the sky.', component: resolveComponent('SettingsAdvanced') },
]

const route = useRoute()
const active = computed(() => SECTIONS.find(section => section.key === route.params.section) ?? SECTIONS[0]!)

useHead({ title: () => `${active.value.label} · Settings` })

// On phones the section list is a sideways row of pills: keep the active
// one in view (a deep link to a late section would otherwise hide it).
// After paint: scrollIntoView during the tap forced a full style and
// layout before the section could show
const links = ref<HTMLElement | null>(null)
function revealActiveLink() {
  afterPaint(() => links.value?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
}
watch(() => active.value.key, revealActiveLink)

// On the frame, drift back to the dashboard if settings are left open, so
// the wall never sits on this page. Any touch restarts the countdown.
const RETURN_AFTER_MS = 5 * 60_000
const kiosk = useKiosk()
let returnTimer: ReturnType<typeof setTimeout> | null = null

function restartReturn() {
  if (returnTimer) clearTimeout(returnTimer)
  returnTimer = setTimeout(() => navigateTo('/'), RETURN_AFTER_MS)
}

// Kept alive between visits (app.vue), so these run on every visit:
// activated also fires on mount, deactivated also before unmount
const visit = ref(0)
let mounted = false
onActivated(() => {
  if (mounted) visit.value++
  mounted = true
  revealActiveLink()
  if (!kiosk.available) return
  restartReturn()
  window.addEventListener('pointerdown', restartReturn, { passive: true })
})

onDeactivated(() => {
  if (returnTimer) clearTimeout(returnTimer)
  returnTimer = null
  window.removeEventListener('pointerdown', restartReturn)
})
</script>

<template>
  <main class="settings-page">
    <nav class="settings-page__nav" aria-label="Settings sections">
      <NuxtLink to="/" class="settings-page__back">
        <AppIcon name="alt-arrow-left" :size="20" />
        Dashboard
      </NuxtLink>
      <h1 class="settings-page__title">Settings</h1>
      <div ref="links" class="settings-page__links">
        <NuxtLink
          v-for="section in SECTIONS"
          :key="section.key"
          :to="`/settings/${section.key}`"
          replace
          class="settings-page__link"
          :class="{ 'settings-page__link--active': section.key === active.key }"
          :aria-current="section.key === active.key ? 'page' : undefined"
        >
          <AppIcon :name="section.icon" :size="22" :bold="section.key === active.key" />
          {{ section.label }}
        </NuxtLink>
      </div>
    </nav>

    <!-- Keyed so each section opens scrolled to the top -->
    <div :key="active.key" class="settings-page__content">
      <div class="settings-page__section">
        <header class="settings-page__header">
          <h2 class="settings-page__heading">{{ active.label }}</h2>
          <p class="settings-page__description">{{ active.description }}</p>
        </header>
        <!-- Remounted on every visit (visit), so each section loads its
             data afresh as it did before the page was kept alive -->
        <component :is="active.component" :key="visit" />
      </div>
    </div>
    <BuildStamp />
  </main>
</template>

<style scoped>
.settings-page {
  flex-direction: row;
  gap: 2rem;
  padding: calc(1.5rem + var(--decor-top)) 0 0 1.5rem;
  color: var(--ink-90);
}

.settings-page__nav {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 0.25rem;
  width: 16rem;
  padding-bottom: 1.5rem;
  overflow-y: auto;
}

.settings-page__back {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  align-self: flex-start;
  height: 2.75rem;
  padding: 0 1rem 0 0.6rem;
  margin-left: -0.6rem;
  border-radius: var(--radius-pill);
  font-size: var(--text-base);
  color: var(--ink-60);
  text-decoration: none;

  &:active {
    background: var(--ink-10);
  }
}

.settings-page__title {
  margin: 0.75rem 0 1.25rem;
  font-size: var(--text-5xl);
  font-weight: 400;
  color: var(--ink-100);
}

.settings-page__links {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.settings-page__link {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  height: 3.25rem;
  padding: 0 1rem;
  border-radius: var(--radius-2xl);
  font-size: var(--text-lg);
  color: var(--ink-70);
  text-decoration: none;
  transition: background 0.2s, color 0.2s;

  &:active {
    background: var(--ink-10);
  }
}

.settings-page__link--active {
  background: var(--ink-10);
  color: var(--ink-100);
}

/* Scrolls on its own, right to the screen edge (scrollbars are hidden) */
.settings-page__content {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: 1.5rem;
}

.settings-page__section {
  display: flex;
  flex-direction: column;
  gap: 1.75rem;
  max-width: 44rem;
  padding: 4.25rem 0 3rem;
}

/* Phones and narrow windows: one column. The section list becomes a row of
   pills that scrolls sideways under the title, and the page scrolls as one */
@media (max-width: 48rem) {
  .settings-page {
    flex-direction: column;
    gap: 0;
    height: auto;
    min-height: 100vh;
    padding: calc(1rem + var(--decor-top)) 0 0;
  }

  .settings-page__nav {
    flex-direction: row;
    flex-wrap: wrap;
    width: auto;
    padding: 0 1rem 0.5rem;
    overflow: visible;
  }

  .settings-page__back {
    flex-basis: 100%;
    margin-left: -0.6rem;
  }

  .settings-page__title {
    flex-basis: 100%;
    margin: 0.25rem 0 0.75rem;
    font-size: var(--text-4xl);
  }

  /* Full-bleed sideways scroller, so the pills can run off both edges */
  .settings-page__links {
    flex: 0 0 calc(100% + 2rem);
    flex-direction: row;
    gap: 0.5rem;
    margin: 0 -1rem;
    padding: 0 1rem 0.25rem;
    overflow-x: auto;
  }

  .settings-page__link {
    flex-shrink: 0;
    gap: 0.5rem;
    height: 2.75rem;
    padding: 0 1rem;
    border: 1px solid var(--ink-10);
    border-radius: var(--radius-pill);
    font-size: var(--text-base);
  }

  .settings-page__content {
    overflow: visible;
    padding: 0 1rem;
  }

  .settings-page__section {
    gap: 1.5rem;
    max-width: none;
    padding: 1.25rem 0 2.5rem;
  }

  .settings-page__heading {
    font-size: var(--text-2xl);
  }
}

.settings-page__header {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.settings-page__heading {
  font-size: var(--text-3xl);
  font-weight: 500;
  color: var(--ink-100);
}

.settings-page__description {
  font-size: var(--text-base);
  color: var(--ink-60);
}
</style>
