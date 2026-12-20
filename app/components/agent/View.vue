<script setup lang="ts">
import type { PublishedAgentView } from '#shared/types/agentView'

// Renders a view an agent composed over MCP (set_view). The view is data
// from the catalogue in shared/types/agentView.ts, never HTML or code.
// Docs: docs/agent-ui.md.
const props = defineProps<{ view: PublishedAgentView }>()

provideAgentData(toRef(props, 'view'))
</script>

<template>
  <div class="agent-view">
    <AgentNode :node="view.root" />
  </div>
</template>

<style scoped>
/* The view's spacing steps (gap / padding: xs…xl) */
.agent-view {
  --agent-space-xs: 0.25rem;
  --agent-space-sm: 0.5rem;
  --agent-space-md: 1rem;
  --agent-space-lg: 1.5rem;
  --agent-space-xl: 2.5rem;
  min-width: 0;
}
</style>
