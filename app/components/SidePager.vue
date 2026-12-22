<script lang="ts">
import type { SolarIconName } from '~/utils/solarIcons'

export interface SidePage<K extends string> {
  key: K
  label: string
  icon: SolarIconName
}
</script>

<script setup lang="ts" generic="Key extends string">
// Swipeable pages with icon pagination dots. Paging is native horizontal
// scroll-snap: the browser does the gesture and momentum, so it's smooth on
// the low-end frame and needs no touch handling here. Each page scrolls
// vertically on its own. Provide one slot per page key.
const props = defineProps<{ pages: SidePage<Key>[] }>()
const active = defineModel<Key>({ required: true })

const pager = ref<HTMLElement | null>(null)
let frame: number | null = null

// The page nearest the scroll position is the active one
function onScroll() {
  if (frame !== null) return
  frame = requestAnimationFrame(() => {
    frame = null
    const el = pager.value
    if (!el || el.clientWidth === 0) return
    const page = props.pages[Math.round(el.scrollLeft / el.clientWidth)]
    if (page && page.key !== active.value) active.value = page.key
  })
}

function goTo(index: number) {
  const el = pager.value
  el?.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' })
}

// Show the model's page without animating: on mount, and when the pages
// are reordered (Settings, live) so the same page stays in view
function jumpToActive() {
  const el = pager.value
  const index = props.pages.findIndex(page => page.key === active.value)
  if (el && index >= 0) el.scrollLeft = index * el.clientWidth
}

onMounted(jumpToActive)
// The dashboard calls this as it hides behind Settings, so coming back
// shows the first page with every page scrolled to the top, as a fresh
// mount would (the dashboard also sets the model to the first page)
function reset() {
  const el = pager.value
  if (!el) return
  for (const page of el.children) page.scrollTop = 0
  el.scrollLeft = 0
}
defineExpose({ reset })
watch(() => props.pages.map(page => page.key).join(), jumpToActive, { flush: 'post' })

// Set from outside (the dashboard's layout picks a page): jump there. A
// change that came from scrolling already matches the page in view.
watch(active, (key) => {
  const el = pager.value
  if (!el || el.clientWidth === 0) return
  if (props.pages[Math.round(el.scrollLeft / el.clientWidth)]?.key !== key) jumpToActive()
}, { flush: 'post' })
</script>

<template>
  <div class="side-pager">
    <div ref="pager" class="side-pager__track" @scroll.passive="onScroll">
      <section
        v-for="page in pages"
        :key="page.key"
        class="side-pager__page"
        :aria-label="page.label"
      >
        <slot :name="page.key" />
      </section>
    </div>

    <nav class="side-pager__dots" aria-label="Panels">
      <button
        v-for="(page, i) in pages"
        :key="page.key"
        class="side-pager__dot"
        :class="{ 'side-pager__dot--active': page.key === active }"
        :aria-label="page.label"
        :aria-current="page.key === active ? 'page' : undefined"
        @click="goTo(i)"
      >
        <AppIcon :name="page.icon" :size="20" :bold="page.key === active" />
      </button>
    </nav>
  </div>
</template>

<style scoped>
.side-pager {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

/* Bleeds into the panel's padding so the swipe area spans the full width;
   pages put the padding back */
.side-pager__track {
  display: flex;
  flex: 1;
  min-height: 0;
  margin: 0 -1rem;
  overflow-x: auto;
  overflow-y: hidden;
  scroll-snap-type: x mandatory;
  /* Don't trigger the browser's back/forward swipe at the ends */
  overscroll-behavior-x: contain;
}

.side-pager__page {
  display: flex;
  flex: 0 0 100%;
  flex-direction: column;
  gap: 1.25rem;
  min-width: 0;
  /* The panel's top inset lives inside the scroll, so content runs right
     up to the panel's edge instead of clipping short of it */
  padding: var(--panel-inset-top, 1rem) 1rem 0;
  overflow-y: auto;
  scroll-snap-align: start;
  scroll-snap-stop: always;
}

.side-pager__dots {
  display: flex;
  justify-content: center;
  gap: 0.25rem;
  padding-top: 0.75rem;
}

/* Small icon, 2.75rem hit area */
.side-pager__dot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border: none;
  border-radius: var(--radius-round);
  background: none;
  color: var(--ink-30);
  cursor: pointer;
  transition: color 0.2s, background 0.2s;
}

.side-pager__dot--active {
  color: var(--ink-100);
  background: var(--ink-10);
}
</style>
