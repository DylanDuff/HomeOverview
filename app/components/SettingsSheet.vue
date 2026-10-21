<script setup lang="ts">
import type { PanelMode } from '~/stores/settings'

// Opened by long-pressing the time in the header.
const settings = useSettingsStore()
const { panelMode, isOpen } = storeToRefs(settings)
const { refreshAll } = useAppStore()

const PANEL_OPTIONS: { value: PanelMode, label: string, hint: string }[] = [
  { value: 'overlay', label: 'Overlay', hint: 'Slides over the page. Smoothest on the frame.' },
  { value: 'resize', label: 'Resize', hint: 'The page narrows to make room.' },
]

const REFRESH_FEEDBACK_MS = 1200
const refreshState = ref<'idle' | 'refreshing' | 'done'>('idle')

function refresh() {
  if (refreshState.value !== 'idle') return
  refreshAll()
  refreshState.value = 'refreshing'
  setTimeout(() => {
    refreshState.value = 'done'
    setTimeout(() => { refreshState.value = 'idle' }, REFRESH_FEEDBACK_MS)
  }, REFRESH_FEEDBACK_MS)
}

const refreshLabel = computed(() => ({ idle: 'Refresh data', refreshing: 'Refreshing…', done: 'Refreshed' })[refreshState.value])
const panelHint = computed(() => PANEL_OPTIONS.find(option => option.value === panelMode.value)?.hint)
</script>

<template>
  <Teleport to="body">
    <Transition name="settings">
      <div v-if="isOpen" class="settings" @click.self="settings.close()">
        <div class="settings__sheet" role="dialog" aria-label="Settings">
          <header class="settings__header">
            <h2 class="settings__title">Settings</h2>
            <button class="settings__close" aria-label="Close" @click="settings.close()">
              <AppIcon name="close" :size="22" />
            </button>
          </header>

          <section class="settings__row">
            <span class="settings__label">Side panel reveal</span>
            <div class="settings__segmented" role="radiogroup" aria-label="Side panel reveal">
              <button
                v-for="option in PANEL_OPTIONS"
                :key="option.value"
                class="settings__segment"
                :class="{ 'settings__segment--active': panelMode === option.value }"
                role="radio"
                :aria-checked="panelMode === option.value"
                @click="panelMode = option.value"
              >
                {{ option.label }}
              </button>
            </div>
            <span class="settings__hint">{{ panelHint }}</span>
          </section>

          <section class="settings__row">
            <button class="settings__action" :disabled="refreshState !== 'idle'" @click="refresh">
              <AppIcon name="refresh" :size="20" :class="{ 'settings__spin': refreshState === 'refreshing' }" />
              {{ refreshLabel }}
            </button>
          </section>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.settings {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  background: rgba(0, 0, 0, 0.6);
}

.settings__sheet {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  width: min(28rem, 100%);
  padding: 1.5rem;
  border: 1px solid var(--white-trans-10);
  border-radius: var(--radius-3xl);
  background: rgb(18, 22, 44);
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.45);
  font-family: var(--font-figtree);
  color: var(--white-trans-90);
}

.settings__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.settings__title {
  font-size: var(--text-2xl);
  font-weight: 500;
}

.settings__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border: none;
  border-radius: 50%;
  background: var(--white-trans-10);
  color: var(--white-trans-80);
  cursor: pointer;
}

.settings__row {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.settings__label {
  font-size: var(--text-sm);
  letter-spacing: 0.3px;
  color: var(--white-trans-60);
}

.settings__hint {
  font-size: var(--text-sm);
  color: var(--white-trans-50);
}

.settings__segmented {
  display: grid;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  gap: 0.3rem;
  padding: 0.3rem;
  border-radius: 999px;
  background: var(--white-trans-10);
}

.settings__segment {
  height: 2.75rem;
  border: none;
  border-radius: 999px;
  background: none;
  font: inherit;
  font-size: var(--text-base);
  color: var(--white-trans-60);
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.settings__segment--active {
  background: var(--white-trans-20);
  color: white;
}

.settings__action {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 3rem;
  border: none;
  border-radius: 999px;
  background: var(--white-trans-10);
  font: inherit;
  font-size: var(--text-base);
  color: var(--white-trans-90);
  cursor: pointer;

  &:disabled {
    cursor: default;
    color: var(--white-trans-60);
  }
}

.settings__spin {
  animation: settings-spin 0.8s linear infinite;
}

@keyframes settings-spin {
  to { transform: rotate(360deg); }
}

.settings-enter-active,
.settings-leave-active {
  transition: opacity 0.2s ease;

  .settings__sheet {
    transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
}

.settings-enter-from,
.settings-leave-to {
  opacity: 0;

  .settings__sheet {
    transform: translateY(12px) scale(0.98);
  }
}
</style>
