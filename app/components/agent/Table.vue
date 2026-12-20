<script setup lang="ts">
import type { AgentNode } from '#shared/types/agentView'

// A small data table (scores, prices, a timetable)
const props = defineProps<{ node: Extract<AgentNode, { type: 'table' }> }>()

const { fill, rows } = useAgentBindings()
const body = computed(() => rows(props.node.rows))
</script>

<template>
  <table class="agent-table">
    <thead>
      <tr>
        <th v-for="column in node.columns" :key="column">{{ column }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(row, index) in body" :key="index">
        <td v-for="(cell, column) in row" :key="column">{{ fill(String(cell)) }}</td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.agent-table {
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
}
th {
  padding: 0 0.5rem 0.4rem 0;
  text-align: left;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-50);
}
td {
  padding: 0.5rem 0.5rem 0.5rem 0;
  border-top: var(--rule-width) solid var(--rule);
  color: var(--ink-90);
}
th:last-child,
td:last-child {
  text-align: right;
  padding-right: 0;
}
</style>
