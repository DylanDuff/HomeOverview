<script setup lang="ts">
import type { SidePage } from "~/components/SidePager.vue";

type SidePanelKey = "home" | "calendar" | "lists" | "email"

const pages: SidePage<SidePanelKey>[] = [
  { key: "home", label: "Home", icon: "home-2" },
  { key: "lists", label: "Lists", icon: "checklist-minimalistic" },
  { key: "email", label: "Email", icon: "letter" },
  { key: "calendar", label: "Calendar", icon: "calendar" },
]

const activePanel = ref<SidePanelKey>("home")

// Side panel starts tucked off the right edge with only a strip showing;
// tapping that strip slides it in, tapping again hides it. How it makes
// room is a per-device setting (stores/settings.ts):
//   overlay: slides in over the page's right side; content stays full width
//   resize:  content smoothly narrows/widens in step with the slide. This
//            animates layout (text re-wraps each frame); overlay only
//            animates a transform
const settings = useSettingsStore()
const { panelMode, panelOpen } = storeToRefs(settings)

// Transitions switch on only after saved settings are applied, so a panel
// left open last visit is simply there on load instead of sliding in
const animated = ref(false)
onMounted(() => {
  settings.load()
  requestAnimationFrame(() => requestAnimationFrame(() => { animated.value = true }))
})
</script>

<template>
  <main class="container p-6">
    <section
      class="dashboard"
      :class="[`dashboard--${panelMode}`, { 'dashboard--narrow': panelMode === 'resize' && panelOpen, 'dashboard--animated': animated }]"
    >
      <div class="overview-pane dashboard__main gap-10">
        <SummaryHeader />
        <LatestUpdates />
        <WeatherSection />
        <News />
      </div>
      <div
        class="dashboard__panel"
        :class="{ 'dashboard__panel--open': panelOpen }"
      >
        <button
          class="panel-handle"
          :aria-label="panelOpen ? 'Hide panel' : 'Show panel'"
          :aria-expanded="panelOpen"
          @click="panelOpen = !panelOpen"
        >
          <span class="panel-handle__pill" />
        </button>
        <div class="action-items-sidebar">
          <SidePager v-model="activePanel" :pages="pages">
            <template #home><ControlGroup /></template>
            <template #lists><TodoLists /></template>
            <template #email><EmailSection /></template>
            <template #calendar><CalendarAgenda /></template>
          </SidePager>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped>
/* Hidden panel slides past the viewport edge; no horizontal scroll */
main {
  overflow: clip;
  /* Matches the panel's padding, so the handle lives in space already there */
  --panel-peek: 1rem;
  --panel-width: calc((100% - 1.5rem) / 4);
}

.dashboard {
  position: relative;
  height: 100%;
}

/* Full width; the gutter keeps text clear of the peeking panel edge */
.dashboard__main {
  height: 100%;
  min-width: 0;
  padding-right: calc(var(--panel-peek) * 0.5);
}

/* Same duration and curve as the panel slide, so the two move together */
.dashboard--resize.dashboard--animated .dashboard__main {
  transition: padding-right 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
}

/* Resize mode, panel open: leave the panel's column plus the gap */
.dashboard--narrow .dashboard__main {
  padding-right: calc(var(--panel-width) + 1.5rem);
}

/* Overlays the page's right side when open. Only `transform` animates, so
   the slide stays smooth on the frame. Hidden: shifted right by its width
   plus the page padding, minus the peek, so just the edge strip shows. */
.dashboard__panel {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 10;
  display: flex;
  width: var(--panel-width);
  transform: translateX(calc(100% + 1.5rem - var(--panel-peek)));
}

.dashboard--animated .dashboard__panel {
  transition: transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.dashboard__panel--open {
  transform: none;
}

.dashboard__panel .action-items-sidebar {
  flex: 1;
}

.dashboard--overlay .dashboard__panel .action-items-sidebar {
  /* Overlay mode covers page content, so it must be opaque (no blur on the
     frame) and lifted with a shadow */
  background: rgb(18, 22, 44);
  box-shadow: -24px 0 48px rgba(0, 0, 0, 0.35);
}

/* Full-height tap strip over the panel's left padding */
.panel-handle {
  position: absolute;
  inset: 0 auto 0 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--panel-peek);
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
}

.panel-handle__pill {
  width: 5px;
  height: 3.5rem;
  border-radius: 999px;
  background: var(--white-trans-40);
  transition: background 0.2s, height 0.2s;

  .panel-handle:active & {
    height: 4.5rem;
    background: var(--white-trans-70);
  }
}
</style>
