<script setup lang="ts">
import type { AgentNode } from '#shared/types/agentView'

// A question for the household. The tapped option goes back to the agent
// (get_view_events) and shows as chosen on every screen; tapping another
// option changes the answer.
const props = defineProps<{ node: Extract<AgentNode, { type: 'choices' }> }>()

const { fill, answer } = useAgentBindings()
// Shown at once, before the live update confirms it
const pending = ref<string | null>(null)
const chosen = computed(() => pending.value ?? answer(props.node.id))
watch(() => answer(props.node.id), () => { pending.value = null })

async function choose(option: string) {
  pending.value = option
  try {
    await answerAgent(props.node.id, option)
  }
  catch {
    pending.value = null
  }
}
</script>

<template>
  <div class="agent-choices">
    <p v-if="node.prompt" class="agent-choices__prompt">{{ fill(node.prompt) }}</p>
    <div class="agent-choices__options" role="radiogroup" :aria-label="node.prompt">
      <button
        v-for="option in node.options"
        :key="option"
        class="agent-choices__option"
        :class="{ 'agent-choices__option--chosen': option === chosen }"
        role="radio"
        :aria-checked="option === chosen"
        @click="choose(option)"
      >
        <AppIcon v-if="option === chosen" name="check" bold :size="18" />
        {{ option }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.agent-choices {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.agent-choices__prompt {
  margin: 0;
  color: var(--ink-90);
  font-size: 1.15rem;
}
.agent-choices__options {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.agent-choices__option {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.7rem 1.15rem;
  border: 1px solid var(--tile-edge);
  border-radius: var(--radius-pill);
  background: var(--tile);
  color: var(--ink-80);
  font: inherit;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.agent-choices__option--chosen {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--on-accent);
}
</style>
