<script setup lang="ts">
import type { AgentNode, AgentTextSize } from '#shared/types/agentView'
import type { SolarIconName } from '~/utils/solarIcons'

// One part of an agent-composed view (docs/agent-ui.md), and its children.
// Layout and content parts render here; live parts (light, todoList,
// events, button, section) are their own components. Every style is a
// class mapped to theme tokens, so a view follows the household theme.
const props = defineProps<{ node: AgentNode }>()

const { fill, shows } = useAgentBindings()

const ICON_SIZES: Record<AgentTextSize, number> = { sm: 16, md: 20, lg: 28, xl: 40, display: 64 }

// The server validated icon names against SOLAR_ICONS
const icon = (name: string) => name as SolarIconName

// Set on every part, not only spanning ones: custom properties inherit, so
// a nested grid's children would otherwise take their card's span
const spanStyle = computed(() => ({ '--span': props.node.span ?? 1 }))
</script>

<template>
  <template v-if="shows(node)">
    <div
      v-if="node.type === 'stack'"
      class="agent-stack"
      :class="[`agent-stack--${node.direction ?? 'column'}`, `agent-gap--${node.gap ?? 'md'}`, `agent-align--${node.align ?? 'stretch'}`, `agent-justify--${node.justify ?? 'start'}`, { 'agent-stack--wrap': node.wrap }]"
      :style="spanStyle"
    >
      <AgentNode v-for="(child, index) in node.children" :key="child.id ?? index" :node="child" />
    </div>

    <div
      v-else-if="node.type === 'grid'"
      class="agent-grid"
      :class="[`agent-gap--${node.gap ?? 'md'}`, { 'agent-grid--multi': node.columns > 1 }]"
      :style="[{ gridTemplateColumns: `repeat(${node.columns}, minmax(0, 1fr))` }, spanStyle]"
    >
      <AgentNode v-for="(child, index) in node.children" :key="child.id ?? index" :node="child" />
    </div>

    <div
      v-else-if="node.type === 'card'"
      class="agent-card"
      :class="[`agent-card--${node.surface ?? 'glass'}`, `agent-pad--${node.padding ?? 'lg'}`]"
      :style="spanStyle"
    >
      <AgentNode v-for="(child, index) in node.children" :key="child.id ?? index" :node="child" />
    </div>

    <hr v-else-if="node.type === 'divider'" class="agent-divider" :style="spanStyle">

    <component
      :is="`h${(node.level ?? 2) + 1}`"
      v-else-if="node.type === 'heading'"
      class="agent-heading"
      :class="[`agent-heading--${node.level ?? 2}`, `agent-tone--${node.tone ?? 'ink'}`]"
      :style="spanStyle"
    >
      {{ fill(node.text) }}
    </component>

    <p
      v-else-if="node.type === 'text'"
      class="agent-text"
      :class="[`agent-size--${node.size ?? 'md'}`, `agent-tone--${node.tone ?? 'soft'}`, `agent-weight--${node.weight ?? 'regular'}`, { 'agent-text--display': node.display }]"
      :style="spanStyle"
    >
      {{ fill(node.text) }}
    </p>

    <span v-else-if="node.type === 'icon'" class="agent-icon" :class="`agent-tone--${node.tone ?? 'ink'}`" :style="spanStyle">
      <AppIcon :name="icon(node.name)" :bold="node.bold" :size="ICON_SIZES[node.size ?? 'md']" />
    </span>

    <div v-else-if="node.type === 'stat'" class="agent-stat" :style="spanStyle">
      <span class="agent-stat__label">
        <AppIcon v-if="node.icon" :name="icon(node.icon)" :size="16" />
        {{ fill(node.label) }}
      </span>
      <span class="agent-stat__value">
        {{ fill(node.value) }}<span v-if="node.unit" class="agent-stat__unit">{{ node.unit }}</span>
      </span>
    </div>

    <span v-else-if="node.type === 'badge'" class="agent-badge" :class="`agent-tone--${node.tone ?? 'accent'}`" :style="spanStyle">
      {{ fill(node.text) }}
    </span>

    <p v-else-if="node.type === 'clock'" class="agent-clock" :class="`agent-size--${node.size ?? 'display'}`" :style="spanStyle">
      <AgentClock :show="node.show ?? 'time'" />
    </p>

    <AgentLight v-else-if="node.type === 'light'" :node="node" :style="spanStyle" />
    <AgentTodoList v-else-if="node.type === 'todoList'" :node="node" :style="spanStyle" />
    <AgentEvents v-else-if="node.type === 'events'" :node="node" :style="spanStyle" />
    <AgentButton v-else-if="node.type === 'button'" :node="node" :style="spanStyle" />
    <AgentSection v-else-if="node.type === 'section'" :name="node.name" :style="spanStyle" />
    <AgentList v-else-if="node.type === 'list'" :node="node" :style="spanStyle" />
    <AgentTable v-else-if="node.type === 'table'" :node="node" :style="spanStyle" />
    <AgentTimeline v-else-if="node.type === 'timeline'" :node="node" :style="spanStyle" />
    <AgentProgress v-else-if="node.type === 'progress'" :node="node" :style="spanStyle" />
    <AgentCountdown v-else-if="node.type === 'countdown'" :node="node" :style="spanStyle" />
    <AgentChart v-else-if="node.type === 'chart'" :node="node" :style="spanStyle" />
    <AgentQr v-else-if="node.type === 'qr'" :node="node" :style="spanStyle" />
    <AgentImage v-else-if="node.type === 'image'" :node="node" :style="spanStyle" />
    <AgentChoices v-else-if="node.type === 'choices'" :node="node" :style="spanStyle" />
    <AgentUpdated v-else-if="node.type === 'updated'" :style="spanStyle" />
  </template>
</template>

<style scoped>
.agent-stack {
  display: flex;
  min-width: 0;
}
.agent-stack--row { flex-direction: row; }
.agent-stack--column { flex-direction: column; }
.agent-stack--wrap { flex-wrap: wrap; }

.agent-grid {
  display: grid;
  min-width: 0;
}
/* A part's span inside its grid (`span` in the view) */
.agent-grid > * {
  grid-column: span var(--span);
}

/* Phones (the main column is a container): grids stack into one column,
   so an agent's desktop layout still reads */
@container (width < 40rem) {
  .agent-grid--multi {
    grid-template-columns: minmax(0, 1fr) !important;
  }
  .agent-grid--multi > * {
    grid-column: auto;
  }
}

.agent-align--start { align-items: flex-start; }
.agent-align--center { align-items: center; }
.agent-align--end { align-items: flex-end; }
.agent-align--stretch { align-items: stretch; }
.agent-justify--start { justify-content: flex-start; }
.agent-justify--center { justify-content: center; }
.agent-justify--end { justify-content: flex-end; }
.agent-justify--between { justify-content: space-between; }

.agent-gap--none { gap: 0; }
.agent-gap--xs { gap: var(--agent-space-xs); }
.agent-gap--sm { gap: var(--agent-space-sm); }
.agent-gap--md { gap: var(--agent-space-md); }
.agent-gap--lg { gap: var(--agent-space-lg); }
.agent-gap--xl { gap: var(--agent-space-xl); }

.agent-pad--none { padding: 0; }
.agent-pad--xs { padding: var(--agent-space-xs); }
.agent-pad--sm { padding: var(--agent-space-sm); }
.agent-pad--md { padding: var(--agent-space-md); }
.agent-pad--lg { padding: var(--agent-space-lg); }
.agent-pad--xl { padding: var(--agent-space-xl); }

/* Same surfaces as the built-in tiles and glass panels */
.agent-card {
  display: flex;
  flex-direction: column;
  gap: var(--agent-space-sm);
  min-width: 0;
  border-radius: var(--radius-2xl);
  border: 1px solid transparent;
}
.agent-card--none { border: 0; }
.agent-card--glass {
  background: var(--glass);
  border-color: var(--glass-edge);
  backdrop-filter: var(--glass-blur);
}
.agent-card--tile {
  background: var(--tile);
  border-color: var(--tile-edge);
  box-shadow: var(--shadow-card);
}
.agent-card--warm {
  background: var(--tile-on);
  border-color: var(--tile-on-edge);
}
.agent-card--accent {
  background: rgba(var(--accent-rgb), 0.14);
  border-color: rgba(var(--accent-rgb), 0.2);
}

.agent-divider {
  border: 0;
  border-top: var(--rule-width) solid var(--rule);
  margin: 0;
}

.agent-tone--ink { color: var(--ink-100); }
.agent-tone--soft { color: var(--ink-70); }
.agent-tone--faint { color: var(--ink-50); }
.agent-tone--accent { color: var(--accent); }
.agent-tone--warm { color: var(--control-accent); }
.agent-tone--danger { color: var(--danger); }

.agent-size--sm { font-size: 0.875rem; }
.agent-size--md { font-size: 1.05rem; }
.agent-size--lg { font-size: 1.35rem; }
.agent-size--xl { font-size: 2rem; line-height: 1.15; }
.agent-size--display { font-size: 4rem; line-height: 1; }

.agent-weight--regular { font-weight: 400; }
.agent-weight--medium { font-weight: 500; }
.agent-weight--bold { font-weight: 700; }

.agent-text {
  margin: 0;
  line-height: 1.4;
}

/* The theme's display face, as the greeting uses it */
.agent-heading,
.agent-text--display,
.agent-clock {
  font-family: var(--font-display);
  font-weight: var(--display-weight);
  font-style: var(--display-style);
  letter-spacing: var(--display-tracking);
}

.agent-heading {
  margin: 0;
  line-height: 1.15;
}
.agent-heading--1 { font-size: 2.6rem; }
.agent-heading--2 { font-size: 1.6rem; }
.agent-heading--3 {
  font-family: var(--font-body);
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-50);
}

.agent-clock {
  margin: 0;
  color: var(--ink-100);
}

.agent-icon {
  display: inline-flex;
}

.agent-stat {
  display: flex;
  flex-direction: column;
  gap: var(--agent-space-xs);
  min-width: 0;
}
.agent-stat__label {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  color: var(--ink-50);
  font-size: 0.85rem;
}
.agent-stat__value {
  font-family: var(--font-display);
  font-size: 2.2rem;
  line-height: 1;
  color: var(--ink-100);
}
.agent-stat__unit {
  font-size: 0.6em;
  vertical-align: 0.55em;
  color: var(--ink-50);
  margin-left: 0.05em;
}

.agent-badge {
  align-self: flex-start;
  padding: 0.2rem 0.65rem;
  border-radius: var(--radius-pill);
  background: var(--ink-10);
  font-size: 0.8rem;
  font-weight: 500;
}
</style>
