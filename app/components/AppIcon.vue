<script setup lang="ts">
import { isSolarIcon, type SolarIconName } from '~/utils/solarIcons'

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

const iconName = computed(() => `solar:${props.name}-${props.bold ? 'bold' : 'linear'}`)

// Every SOLAR_ICONS rule is already in the page's CSS (modules/solarIconCss),
// so those render as the same <span> @nuxt/icon's <Icon> produces, without
// its per-icon runtime (name resolving that re-sorted every icon collection,
// a stylesheet scan, watchers). <Icon> stays as the fallback for a name
// that isn't in the list. Docs: docs/performance.md.
</script>

<template>
  <span
    v-if="isSolarIcon(props.name)"
    :class="['iconify', `i-${iconName}`]"
    aria-hidden="true"
    :style="{ fontSize: `${props.size}px` }"
  />
  <Icon v-else :name="iconName" :size="`${props.size}px`" />
</template>
