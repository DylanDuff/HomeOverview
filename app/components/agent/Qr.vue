<script setup lang="ts">
import { encode } from 'uqr'
import type { AgentNode } from '#shared/types/agentView'

// A QR code (a recipe, a ticket, a link to open on a phone), drawn as SVG
// rects (dark on light in every theme): no markup from anywhere else
const props = defineProps<{ node: Extract<AgentNode, { type: 'qr' }> }>()

const { fill } = useAgentBindings()
const code = computed(() => encode(fill(props.node.value), { border: 1 }))
const cells = computed(() => code.value.data.flatMap((row, y) => row.flatMap((on, x) => on ? [{ x, y }] : [])))
</script>

<template>
  <figure class="agent-qr">
    <svg :viewBox="`0 0 ${code.size} ${code.size}`" class="agent-qr__code" shape-rendering="crispEdges" role="img" :aria-label="node.caption ?? 'QR code'">
      <rect v-for="cell in cells" :key="`${cell.x},${cell.y}`" :x="cell.x" :y="cell.y" width="1" height="1" />
    </svg>
    <figcaption v-if="node.caption" class="agent-qr__caption">{{ fill(node.caption) }}</figcaption>
  </figure>
</template>

<style scoped>
.agent-qr {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
  margin: 0;
}
.agent-qr__code {
  width: 7.5rem;
  height: 7.5rem;
  padding: 0.4rem;
  border-radius: var(--radius-2xl);
  background: var(--qr-light);
  fill: var(--qr-dark);
}
.agent-qr__caption {
  color: var(--ink-60);
  font-size: 0.875rem;
}
</style>
