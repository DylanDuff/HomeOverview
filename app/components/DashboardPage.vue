<script setup lang="ts">
import type { SidePage } from "~/components/SidePager.vue";
import type { SidePageKey } from "#shared/utils/sidePages";
import { LAYOUT_DETAILS } from "#shared/utils/layouts";

// The dashboard (route /, pages/index.vue). app.vue renders it outside
// NuxtPage and only hides it while Settings is open (`shown`), so coming
// back re-shows a page whose layout the browser kept instead of
// rebuilding or even re-laying it out (the slowest tap on the frame).
// Leaving resets it to the top on the first panel page, so coming back
// looks like a fresh page did. Docs: docs/settings.md#kept-alive.
const props = defineProps<{ shown: boolean }>()

// Page order is household-wide, set in Settings > Panel pages. Pages whose
// integration isn't set up yet (Seerr…) are left out entirely.
const { visibleOrder: pageOrder } = storeToRefs(useSidePagesStore())
const pages = computed<SidePage<SidePageKey>[]>(() => pageOrder.value.map(key => ({ key, ...SIDE_PAGE_DETAILS[key] })))

// The layout for this time of day (stores/layout.ts) decides what leads the
// main column and which panel page opens. Docs: docs/layouts.md.
const { active: layout } = storeToRefs(useLayoutStore())
// Weekend evenings lead with something to watch, so fall back to the
// catch-up paragraph until the library has something
const hasFeature = computed(() => (useArrStore().data?.recent.length ?? 0) > 0)

// The layout's page if the panel shows it, else the first page
function layoutPage(): SidePageKey {
  const wanted = LAYOUT_DETAILS[layout.value].panelPage
  return wanted && pageOrder.value.includes(wanted) ? wanted : pageOrder.value[0]!
}

// Opens on the layout's page and moves to it when the layout changes. If
// the page in view is hidden (its integration was removed), fall back.
const activePanel = ref<SidePageKey>(layoutPage())
watch(layout, () => { activePanel.value = layoutPage() })
watch(pageOrder, (keys) => {
  if (!keys.includes(activePanel.value)) activePanel.value = layoutPage()
})

// Side panel starts tucked off the right edge with only a strip showing;
// tapping that strip slides it in, tapping again hides it. How it makes
// room is a per-device setting (stores/settings.ts):
//   overlay: slides in over the page's right side; content stays full width
//   resize:  content smoothly narrows/widens in step with the slide. This
//            animates layout (text re-wraps each frame); overlay only
//            animates a transform
const settings = useSettingsStore()
const { panelMode, panelOpen } = storeToRefs(settings)

// Household-wide (Settings > Appearance). Hidden, the button's size is zeroed
// too, so nothing keeps room for it (see --open-settings-room below).
const { visible: settingsButtonVisible } = storeToRefs(useSettingsButtonStore())

// Transitions switch on only after saved settings are applied (app.vue loads
// them right after this mounts), so a panel left open last visit is simply
// there on load instead of sliding in
const animated = ref(false)

// The handle also drags: the panel follows the finger and settles open or
// closed on release (usePanelDrag). A tap still toggles. On phones the panel
// is a full-page shade pulled down from a chevron at the top right (and
// pushed back up from the grabber at its foot), so it drags vertically.
// Same condition as the phone block in the styles below.
const panel = ref<HTMLElement | null>(null)
const phoneShade = () => matchMedia('(width < 48rem)').matches && !document.documentElement.hasAttribute('data-frame')
const { dragging, handlers: handleEvents } = usePanelDrag(panel, panelOpen, () => (phoneShade() ? 'y' : 'x'))
onMounted(() => {
  requestAnimationFrame(() => requestAnimationFrame(() => { animated.value = true }))
})

// Lists, Email and Media pull to refresh: each re-reads its source now
// instead of waiting on the live stream. Docs: docs/side-panel.md#pull-to-refresh.
const todos = useTodosStore()
const email = useEmailStore()
const arr = useArrStore()
const seerr = useSeerrStore()
const refreshMedia = () => Promise.all([arr.refresh(), seerr.refresh()])

// Reset on the way out, before the hide renders: the page is still laid
// out then, so these writes are cheap and nothing shows them
const overview = ref<HTMLElement | null>(null)
const pager = ref<{ reset: () => void } | null>(null)
watch(() => props.shown, (shown) => {
  if (shown) return
  if (overview.value) overview.value.scrollTop = 0
  pager.value?.reset()
  activePanel.value = layoutPage()
})
</script>

<template>
  <main :class="{ 'dashboard-page--hidden': !shown }">
    <section
      class="dashboard"
      :class="[`dashboard--${panelMode}`, { 'dashboard--narrow': panelMode === 'resize' && panelOpen, 'dashboard--animated': animated }]"
      :style="settingsButtonVisible ? undefined : { '--open-settings-size': '0px' }"
    >
      <div ref="overview" class="overview-pane dashboard__main gap-10">
        <!-- A theme can supply the header or, per layout, the whole column
             (utils/themeParts.ts). These are the defaults. -->
        <ThemePart name="main">
          <LeadNightClock v-if="layout === 'night'" />
          <template v-else>
            <ThemePart v-slot="header" name="header"><SummaryHeader :layout="header.layout" /></ThemePart>
            <template v-if="layout === 'weekday'">
              <LatestUpdates />
              <News />
            </template>
            <template v-else-if="layout === 'weekdayEvening'">
              <div class="lead-row">
                <LeadTomorrow />
                <LeadTonight />
              </div>
              <LeadUrgentEmails />
            </template>
            <template v-else-if="layout === 'weekendDay'">
              <LeadWeather />
              <LeadPlans />
              <LeadUrgentEmails />
              <News />
            </template>
            <template v-else>
              <LeadFeature v-if="hasFeature" />
              <LatestUpdates v-else />
              <LeadUrgentEmails />
            </template>
          </template>
        </ThemePart>
      </div>
      <!-- While the panel covers the page, a tap anywhere else closes it and
           does nothing else. Closes on click, not pointerdown, so the tap's
           click can't land on what was underneath. CSS hides it where the
           panel sits beside the content (resize mode, pinned). -->
      <div v-if="panelOpen" class="panel-backdrop" aria-hidden="true" @click="panelOpen = false" />
      <!-- Phones only (CSS): pull down to open the shade, like Control Center -->
      <button
        class="shade-chevron"
        aria-label="Show controls"
        :aria-expanded="panelOpen"
        v-on="handleEvents"
      >
        <span class="shade-grabber__pill" />
      </button>
      <div
        ref="panel"
        class="dashboard__panel"
        :class="{ 'dashboard__panel--open': panelOpen, 'dashboard__panel--dragging': dragging }"
      >
        <button
          class="panel-handle"
          :aria-label="panelOpen ? 'Hide panel' : 'Show panel'"
          :aria-expanded="panelOpen"
          v-on="handleEvents"
        >
          <span class="panel-handle__pill" />
        </button>
        <div class="action-items-sidebar">
          <SidePager ref="pager" v-model="activePanel" :pages="pages">
            <template #home><ControlGroup /></template>
            <template #lists><PullToRefresh :refresh="todos.refresh"><TodoLists /></PullToRefresh></template>
            <template #email><PullToRefresh :refresh="email.refresh"><EmailSection /></PullToRefresh></template>
            <template #calendar><CalendarAgenda /></template>
            <template #media><PullToRefresh :refresh="refreshMedia"><MediaPage /></PullToRefresh></template>
          </SidePager>
          <!-- Phones only (CSS): tap or push up to put the shade away -->
          <button class="shade-grabber" aria-label="Hide controls" v-on="handleEvents">
            <span class="shade-grabber__pill" />
          </button>
        </div>
      </div>
      <OpenSettingsButton v-if="settingsButtonVisible" />
    </section>
    <ScreenDimmer />
  </main>
</template>

<style scoped>
/* While Settings shows: out of the flow and skipped by style, layout,
   paint and hit testing, but the browser keeps its layout for the way
   back. Same box as when shown, so that layout stays valid. Below the
   page in flow (z-index), so its empty box can't take Settings' taps; not
   pointer-events or visibility, which every child would inherit and have
   to restyle on the way back. */
.dashboard-page--hidden {
  position: fixed;
  inset: 0;
  z-index: -1;
  content-visibility: hidden;
}

/* Hidden panel slides past the viewport edge; no horizontal scroll.
   No padding here: it lives inside the scrolling column (and the panel's
   inset) so content scrolls right off the screen instead of clipping short.
   These variables are also read by full-bleed children (News). */
main {
  overflow: clip;
  --page-padding: 1.5rem;
  --panel-gap: 1.5rem;
  /* Matches the panel's padding, so the handle lives in space already there */
  --panel-peek: 1rem;
  --panel-width: calc((100% - 2 * var(--page-padding) - var(--panel-gap)) / 4);
  /* OpenSettingsButton, bottom-left; the column leaves room below for it */
  --open-settings-size: 2.75rem;
}

.dashboard {
  position: relative;
  height: 100%;
  /* The button and a gap beside it, for theme rows that sit level with it.
     Gaps use min() so they go with the button when its size is 0. */
  --open-settings-room: calc(var(--open-settings-size) + min(1rem, var(--open-settings-size)));
}

/* Full screen width, scrolling to the screen's edges. The right padding
   keeps text clear of the peeking panel edge. --bleed-right is how far a
   full-bleed child may extend past the content edge: to the screen edge
   normally, to the panel's edge when it's open beside the content. */
.dashboard__main {
  --main-padding-right: calc(var(--page-padding) + var(--panel-peek) * 0.5);
  --bleed-right: var(--main-padding-right);
  /* What a header's first line leaves free at its right end: the phone
     layout's chevron sits there */
  --chevron-space: 0px;
  height: 100%;
  min-width: 0;
  /* Extra room at the foot so the last of News scrolls clear of the
     settings button in the corner */
  padding: calc(var(--page-padding) + var(--decor-top)) var(--main-padding-right) calc(var(--page-padding) + var(--open-settings-size) + min(var(--page-padding), var(--open-settings-size))) var(--page-padding);
  /* Children size to the column, not the viewport: it narrows on phones and
     in resize mode with the panel open (SummaryHeader, WeatherGlance) */
  container-type: inline-size;
}

/* Same duration and curve as the panel slide, so the two move together */
.dashboard--resize.dashboard--animated .dashboard__main {
  transition: padding-right 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
}

/* Resize mode, panel open: leave the panel's column plus the gap. Not on
   phones, where the panel covers the page (below) */
@media (width >= 48rem) {
  .dashboard--narrow .dashboard__main {
    --main-padding-right: calc(var(--panel-width) + var(--panel-gap) + var(--page-padding));
    --bleed-right: var(--panel-gap);
  }
}

/* Two lead cards side by side, stacked when the column is narrow */
.lead-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
  gap: 1.25rem;
}

/* Transparent tap catcher over the page, just under the panel */
.panel-backdrop {
  position: absolute;
  inset: 0;
  z-index: 9;
}

/* Resize mode makes room beside the panel from 48rem up, so nothing is
   covered and the page stays usable */
@media (width >= 48rem) {
  .dashboard--resize .panel-backdrop {
    display: none;
  }
}

/* Overlays the page's right side when open. Only `transform` animates, so
   the slide stays smooth on the frame. Hidden: shifted right by its width
   plus the page padding, minus the peek, so just the edge strip shows. */
.dashboard__panel {
  position: absolute;
  top: var(--page-padding);
  right: var(--page-padding);
  bottom: var(--page-padding);
  z-index: 10;
  display: flex;
  width: var(--panel-width);
  transform: translateX(calc(100% + var(--page-padding) - var(--panel-peek)));
}

.dashboard--animated .dashboard__panel {
  transition: transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
}

/* Follows the finger with an inline transform; no easing while it does */
.dashboard--animated .dashboard__panel--dragging {
  transition: none;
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
  background: var(--surface);
  box-shadow: var(--shadow-panel);
}

/* Full-height tap and drag strip over the panel's left padding. The page
   mustn't scroll or pan under a drag that starts here. */
.panel-handle {
  touch-action: none;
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
  border-radius: var(--radius-pill);
  background: var(--ink-40);
  transition: background 0.2s, height 0.2s;

  .panel-handle:active & {
    height: 4.5rem;
    background: var(--ink-70);
  }
}

/* Large screens other than the frame: the panel is pinned beside the
   content, with no handle to tuck it away, so panelOpen and panelMode
   don't apply. The frame (data-frame on <html>, set before first paint)
   keeps the tap-and-drag panel whatever its resolution. */
@media (width >= 64rem) {
  :root:not([data-frame]) .dashboard__main {
    --main-padding-right: calc(var(--panel-width) + var(--panel-gap) + var(--page-padding));
    --bleed-right: var(--panel-gap);
    transition: none;
  }

  :root:not([data-frame]) .dashboard__panel {
    transform: none;
    transition: none;
  }

  :root:not([data-frame]) .panel-handle,
  :root:not([data-frame]) .panel-backdrop {
    display: none;
  }

  /* Beside the content, not over it: the glass look, as in resize mode */
  :root:not([data-frame]) .dashboard__panel .action-items-sidebar {
    background: var(--glass);
    box-shadow: var(--shadow-card);
  }
}

/* Tablets: a quarter of the width is too narrow for the panel's controls */
@media (48rem <= width < 64rem) {
  main {
    --panel-width: max(calc((100% - 2 * var(--page-padding) - var(--panel-gap)) / 4), 18rem);
  }
}

/* Phone-only controls; shown by the phone block below */
.shade-chevron,
.shade-grabber {
  display: none;
}

/* Phones: a quarter-width column is unusably narrow, so the panel becomes a
   full-page shade, like Control Center: pulled down from a chevron at the
   top right, pushed back up from a grabber at its foot. panelMode doesn't
   apply. Not on the frame (data-frame), whatever its size; the JS side
   (phoneShade) checks the same condition. */
@media (width < 48rem) {
  main {
    --page-padding: 1rem;
    --panel-peek: 0px;
  }

  :root:not([data-frame]) .dashboard__panel {
    position: fixed;
    inset: 0;
    z-index: 40;
    width: auto;
    transform: translateY(-100%);
  }

  :root:not([data-frame]) .dashboard__panel--open {
    transform: none;
  }

  :root:not([data-frame]) .panel-handle,
  :root:not([data-frame]) .panel-backdrop {
    display: none;
  }

  :root:not([data-frame]) .dashboard__panel .action-items-sidebar {
    display: flex;
    flex-direction: column;
    /* Clear the status bar and home indicator where the page runs under them
       (the top inside SidePager's scroll, as on every panel) */
    --panel-inset-top: calc(1rem + env(safe-area-inset-top));
    padding-top: 0;
    padding-bottom: env(safe-area-inset-bottom);
    border: none;
    border-radius: 0;
    background: var(--surface);
    box-shadow: none;
  }

  :root:not([data-frame]) .shade-chevron {
    position: absolute;
    top: calc(var(--page-padding) + env(safe-area-inset-top));
    right: var(--page-padding);
    z-index: 5;
    display: flex;
    align-items: center;
    justify-content: center;
    /* Same pill as the shade's grabber; the button around it keeps a
       thumb-sized hit area */
    width: 3.5rem;
    height: 2.75rem;
    margin: -0.75rem -0.5rem 0 0;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
    touch-action: none;
  }

  /* Less air between sections, so more fits above the fold */
  .dashboard__main {
    gap: 1.75rem;
  }

  :root:not([data-frame]) .dashboard__main {
    --chevron-space: 2.5rem;
  }

  /* The pager takes the height left above the grabber */
  :root:not([data-frame]) .dashboard__panel .side-pager {
    flex: 1;
    height: auto;
  }

  :root:not([data-frame]) .dashboard__panel .action-items-sidebar::after {
    display: none;
  }

  :root:not([data-frame]) .shade-grabber {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 2.25rem;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
    touch-action: none;
  }

  .shade-grabber__pill {
    width: 2.5rem;
    height: 5px;
    border-radius: var(--radius-pill);
    background: var(--ink-30);
    transition: background 0.2s, width 0.2s;

    .shade-grabber:active &,
    .shade-chevron:active & {
      width: 3.5rem;
      background: var(--ink-60);
    }
  }
}
</style>
