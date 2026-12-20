<script setup lang="ts">
import type { AgentNode } from '#shared/types/agentView'

// A small bar or line chart drawn as SVG in the theme's accent. Bars
// carry their value on top; no axes (glanceable, not analytical)
const props = defineProps<{ node: Extract<AgentNode, { type: 'chart' }> }>()

const { rows } = useAgentBindings()
const points = computed(() => rows(props.node.points))

const WIDTH = 300
const HEIGHT = 100
const max = computed(() => Math.max(...points.value.map(point => point.value), 0) || 1)
const step = computed(() => WIDTH / Math.max(points.value.length, 1))
const y = (value: number) => HEIGHT - (value / max.value) * (HEIGHT - 16)
const line = computed(() => points.value.map((point, index) => `${index ? 'L' : 'M'}${step.value * (index + 0.5)},${y(point.value)}`).join(' '))
</script>

<template>
  <figure class="agent-chart">
    <svg :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" preserveAspectRatio="none" class="agent-chart__plot" aria-hidden="true">
      <template v-if="node.kind === 'line'">
        <path :d="line" class="agent-chart__line" vector-effect="non-scaling-stroke" />
      </template>
      <template v-else>
        <rect
          v-for="(point, index) in points"
          :key="index"
          :x="step * index + step * 0.18"
          :y="y(point.value)"
          :width="step * 0.64"
          :height="HEIGHT - y(point.value)"
          rx="3"
          class="agent-chart__bar"
        />
      </template>
    </svg>
    <figcaption class="agent-chart__labels">
      <span v-for="(point, index) in points" :key="index" class="agent-chart__label">
        <span class="agent-chart__value">{{ point.value }}{{ node.unit }}</span>
        {{ point.label }}
      </span>
    </figcaption>
  </figure>
</template>

<style scoped>
.agent-chart {
  margin: 0;
}
.agent-chart__plot {
  display: block;
  width: 100%;
  height: 6rem;
}
.agent-chart__bar {
  fill: rgba(var(--accent-rgb), 0.75);
}
.agent-chart__line {
  fill: none;
  stroke: var(--accent);
  stroke-width: 2.5;
}
.agent-chart__labels {
  display: flex;
  margin-top: 0.4rem;
}
.agent-chart__label {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  font-size: 0.75rem;
  color: var(--ink-50);
}
.agent-chart__value {
  color: var(--ink-80);
  font-variant-numeric: tabular-nums;
}
</style>
