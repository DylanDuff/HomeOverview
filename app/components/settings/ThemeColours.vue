<script setup lang="ts">
import { matchingPreset, themeColourOptions } from '#shared/utils/themeColours'

// Settings > Appearance: the current theme's own colours, for themes that
// offer them (shared/utils/themeColours.ts). A preset sets every slot; each
// slot can then be changed by itself.
const themeStore = useThemeStore()
const { theme, details, colours } = storeToRefs(themeStore)

const options = computed(() => themeColourOptions(theme.value))
const currentPreset = computed(() => matchingPreset(theme.value, colours.value)?.key)

// On `change` (picker closed), not `input`: that fires all through a drag
function pick(slot: string, event: Event) {
  themeStore.setColours({ ...colours.value, [slot]: (event.target as HTMLInputElement).value })
}
</script>

<template>
  <SettingsGroup v-if="options" title="Colours" :description="`For the ${details.label} theme, on every screen in the house.`">
    <SettingsRow label="Presets">
      <div class="theme-colours__presets" role="radiogroup" aria-label="Colour presets">
        <button
          v-for="preset in options.presets"
          :key="preset.key"
          class="theme-colours__preset"
          :class="{ 'theme-colours__preset--current': preset.key === currentPreset }"
          role="radio"
          :aria-checked="preset.key === currentPreset"
          @click="themeStore.setColours(preset.colours)"
        >
          <span class="theme-colours__swatch">
            <span v-for="slot in options.slots" :key="slot.key" :style="{ background: preset.colours[slot.key] }" />
          </span>
          {{ preset.label }}
        </button>
      </div>
    </SettingsRow>
    <SettingsRow v-for="slot in options.slots" :key="slot.key" :label="slot.label" :hint="slot.hint" inline>
      <input
        type="color"
        class="theme-colours__input"
        :aria-label="`${slot.label} colour`"
        :value="colours[slot.key]"
        @change="pick(slot.key, $event)"
      >
    </SettingsRow>
  </SettingsGroup>
</template>

<style scoped>
.theme-colours__presets {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
  gap: 0.5rem;
}

.theme-colours__preset {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.6rem;
  border: 1px solid transparent;
  border-radius: var(--radius-lg);
  background: var(--ink-10);
  font: inherit;
  font-size: var(--text-sm);
  color: var(--ink-70);
  text-align: left;
  cursor: pointer;
}

.theme-colours__preset--current {
  border-color: var(--ink-100);
  color: var(--ink-100);
}

.theme-colours__swatch {
  display: flex;
  height: 1.75rem;
  border-radius: var(--radius-sm);
  overflow: hidden;

  span {
    flex: 1;
  }
}

.theme-colours__input {
  align-self: flex-end;
  width: 5rem;
  height: 2.75rem;
  padding: 0;
  border: 1px solid var(--ink-30);
  border-radius: var(--radius-lg);
  background: none;
  overflow: hidden;
  cursor: pointer;

  &::-webkit-color-swatch-wrapper {
    padding: 0;
  }

  &::-webkit-color-swatch {
    border: none;
  }
}
</style>
