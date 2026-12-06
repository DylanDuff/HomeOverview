<script setup lang="ts">
// The full-height reading dialog shared by the link reader (LinkPopover)
// and the email reader (EmailReader): a header with a small kicker line, a
// title and round action buttons (ReaderDialogButton), then the body.
// Tapping the scrim (a press that starts on it) or pressing Escape closes
// it. Phones get the whole
// screen. Rendered at the app root, outside .dashboard__main, so the main
// column's container containment can't trap it.
const props = defineProps<{ open: boolean, kicker?: string, title?: string }>()
const emit = defineEmits<{ close: [] }>()

const root = ref<HTMLElement | null>(null)

// Only a press that started on the scrim closes it. A touch tap that opens
// the dialog (an email row opens on pointerup) is followed by a click that
// Android aims at whatever is under the finger by then: the new scrim.
const scrimPressed = ref(false)

function onScrimClick() {
  if (scrimPressed.value) emit('close')
  scrimPressed.value = false
}

// Only the topmost dialog closes (a link opened from an email stacks above)
function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !props.open) return
  const dialogs = document.querySelectorAll('.reader-dialog')
  if (dialogs[dialogs.length - 1] === root.value) emit('close')
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Transition name="reader-dialog">
    <div
      v-if="open"
      ref="root"
      class="reader-dialog"
      @pointerdown.self="scrimPressed = true"
      @click.self="onScrimClick"
    >
      <div class="reader-dialog__panel" role="dialog" aria-modal="true" :aria-label="title">
        <header class="reader-dialog__header">
          <slot name="heading">
            <div class="reader-dialog__heading">
              <span class="reader-dialog__kicker">{{ kicker }}</span>
              <span class="reader-dialog__title">{{ title }}</span>
            </div>
          </slot>
          <slot name="actions" />
          <ReaderDialogButton icon="close" label="Close" @click="emit('close')" />
        </header>

        <div class="reader-dialog__body">
          <slot />
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.reader-dialog {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4vh 5vw;
  background: var(--scrim);
  backdrop-filter: var(--scrim-blur);
}

.reader-dialog__panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 1100px;
  height: 100%;
  border-radius: var(--radius-3xl);
  background: var(--surface-popover);
  border: 1px solid var(--surface-edge);
  box-shadow: var(--shadow-overlay);
  overflow: hidden;
  font-family: var(--font-body);
}

.reader-dialog__header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem 1rem 1rem 1.5rem;
  border-bottom: 1px solid var(--ink-10);
}

.reader-dialog__heading {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.reader-dialog__kicker {
  font-size: var(--text-xs);
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: var(--ink-50);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.reader-dialog__title {
  font-size: var(--text-lg);
  color: var(--ink-90);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.reader-dialog__body {
  position: relative;
  flex: 1;
  min-height: 0;
}

/* Phones: the whole screen, no inset card */
@media (width < 48rem) {
  .reader-dialog {
    padding: 0;
  }

  .reader-dialog__panel {
    border: none;
    border-radius: 0;
    background: var(--surface);
  }

  .reader-dialog__header {
    gap: 0.5rem;
    padding: 0.75rem 0.75rem 0.75rem 1rem;
  }
}

.reader-dialog-enter-active,
.reader-dialog-leave-active {
  transition: opacity 0.2s ease;

  .reader-dialog__panel {
    transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
}

.reader-dialog-enter-from,
.reader-dialog-leave-to {
  opacity: 0;

  .reader-dialog__panel {
    transform: translateY(16px) scale(0.98);
  }
}
</style>
