<script setup lang="ts">
import { LAYOUT_DETAILS, LAYOUT_KEYS, type LayoutKey } from '#shared/utils/layouts'

// Pick a layout by hand (long press the greeting). It holds on this screen
// until the schedule moves on to its next layout (stores/layout.ts).
// Teleported: fixed overlays can't live inside the dashboard's main column,
// whose container containment would trap them.
const open = defineModel<boolean>('open', { required: true })

const layout = useLayoutStore()
const { active, scheduled, picked } = storeToRefs(layout)

function choose(key: LayoutKey | null) {
  layout.pick(key)
  open.value = false
}
</script>

<template>
  <Teleport to="body">
    <Transition name="control-overlay">
      <ControlOverlay v-if="open" name="Layout" :value="LAYOUT_DETAILS[active].label" @close="open = false">
        <div class="layout-picker">
          <SettingsButton icon="restart" :strong="!picked" @click="choose(null)">
            Follow the schedule ({{ LAYOUT_DETAILS[scheduled].label.toLowerCase() }})
          </SettingsButton>
          <SettingsButton
            v-for="key in LAYOUT_KEYS"
            :key="key"
            :strong="picked && key === active"
            @click="choose(key)"
          >
            {{ LAYOUT_DETAILS[key].label }}
          </SettingsButton>
        </div>
      </ControlOverlay>
    </Transition>
  </Teleport>
</template>

<style scoped>
.layout-picker {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.6rem;
  width: min(22rem, calc(100vw - 2rem));
}
</style>
