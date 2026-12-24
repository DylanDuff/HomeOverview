<script setup lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'

// Solar icon set (https://icon-sets.iconify.design/solar/), Linear style by
// default. `bold` switches to the filled Bold style — reserve it for on/active
// states (active tab, light on) so they read at a glance.
const props = withDefaults(
  defineProps<{
    name: SolarIconName
    size?: number
    bold?: boolean
  }>(),
  { size: 16, bold: false },
)

// Every SOLAR_ICONS rule (both styles) is already in the page's CSS
// (modules/solarIconCss, which fails the build on a name the set lacks),
// and `name` can only be one of them. So this renders the same <span>
// @nuxt/icon's <Icon> did, without its runtime: per-icon name resolving
// that re-sorted every Iconify collection, a stylesheet scan, watchers,
// and ~40 KB of client code. Docs: docs/performance.md.
// A theme may swap some icons for its own (THEME_DETAILS icons, e.g. a
// star for lights in Christmas). The theme is SSR'd, so this matches on
// hydration. A theme's own drawings (app/assets/icons/<theme>/) need nothing
// here: CSS puts them in place of the Solar ones. Docs: docs/themes.md#theme-icons.
const themeStore = useThemeStore()
const iconClass = computed(() => {
  const name = themeStore.details.icons?.[props.name] ?? props.name
  return `i-solar:${name}-${props.bold ? 'bold' : 'linear'}`
})
</script>

<template>
  <span :class="['iconify', iconClass]" aria-hidden="true" :style="{ fontSize: `${props.size}px` }" />
</template>
