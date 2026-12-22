<script setup lang="ts">
import { themePart, type ThemePartName } from '~/utils/themeParts'

// One part of the dashboard: the current theme's own (utils/themeParts.ts),
// or the default in the slot. Both get the current layout.
const props = defineProps<{ name: ThemePartName }>()

const { theme } = storeToRefs(useThemeStore())
const { active: layout } = storeToRefs(useLayoutStore())
const part = computed(() => themePart(theme.value, props.name, layout.value))
</script>

<template>
  <component :is="part" v-if="part" :layout="layout" />
  <slot v-else :layout="layout" />
</template>
