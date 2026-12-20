<script setup lang="ts">
import type { AgentNode } from '#shared/types/agentView'

// A picture the agent chose, fetched through this server
// (/api/agent/image), never straight from the frame
const props = defineProps<{ node: Extract<AgentNode, { type: 'image' }> }>()

const src = computed(() => `/api/agent/image?url=${encodeURIComponent(props.node.src)}`)
</script>

<template>
  <img class="agent-image" :class="`agent-image--${node.aspect ?? 'wide'}`" :src="src" :alt="node.alt" loading="lazy" decoding="async">
</template>

<style scoped>
.agent-image {
  display: block;
  width: 100%;
  object-fit: cover;
  border-radius: var(--radius-2xl);
  background: var(--tile);
}
.agent-image--wide { aspect-ratio: 16 / 9; }
.agent-image--square { aspect-ratio: 1; }
.agent-image--tall { aspect-ratio: 3 / 4; }
</style>
