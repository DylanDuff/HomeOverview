<script setup lang="ts">
import type { AgentNode } from '#shared/types/agentView'
import { findLight } from '#shared/utils/agentData'

// A light tile, the same LightControl the Home page uses: tap toggles,
// with the store's optimistic state. Nothing renders if the light is gone.
const props = defineProps<{ node: Extract<AgentNode, { type: 'light' }> }>()

const lights = useLightsStore()
const light = computed(() => findLight(lights.lights ?? [], props.node.entityId))
const detail = computed(() => {
  const current = light.value
  return current?.dimmable && lights.effectiveState(current) ? `${lights.brightnessOf(current)}%` : undefined
})
</script>

<template>
  <LightControl
    v-if="light"
    class="agent-light"
    :name="node.label ?? light.name"
    icon="lightbulb"
    :active="lights.effectiveState(light)"
    :action="() => lights.toggle(light!)"
    :detail="detail"
  />
</template>
