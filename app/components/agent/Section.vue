<script setup lang="ts">
import type { AgentSectionName } from '#shared/types/agentView'

// A whole built-in section, placed wherever the agent puts it
defineProps<{ name: AgentSectionName }>()
</script>

<template>
  <SummaryHeader v-if="name === 'summaryHeader'" />
  <LatestUpdates v-else-if="name === 'latestUpdates'" />
  <News v-else-if="name === 'news'" />
  <WeatherGlance v-else-if="name === 'weather'" />
  <CalendarAgenda v-else-if="name === 'calendar'" />
  <ControlGroup v-else-if="name === 'controls'" />
  <TodoLists v-else-if="name === 'lists'" />
</template>
