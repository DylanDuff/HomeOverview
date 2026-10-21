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

const iconName = computed(() => `solar:${props.name}-${props.bold ? 'bold' : 'linear'}`)
</script>

<template>
  <Icon :name="iconName" :size="`${props.size}px`" />
</template>
