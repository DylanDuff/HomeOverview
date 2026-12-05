<script setup lang="ts">
import type { BackdropPhoto } from '#shared/types/backdrop'

// The household background photo (stores/backdrop.ts), full screen behind
// the dashboard, for themes whose backdrop is 'photo'. A new photo is
// decoded off screen, then faded in over the old one, which is dropped
// when the fade ends: at most two images, and only opacity animates, so
// the frame keeps up. Unsplash photos come at the width each screen needs
// (srcset); an uploaded image is served as saved.
const { photo } = storeToRefs(useBackdropStore())

interface Layer {
  id: number
  photo: BackdropPhoto
  // The first layer is in the server's HTML: no fade
  fade: boolean
  // Couldn't load (offline, removed): hidden, so no broken-image icon
  failed?: boolean
}

const WIDTHS = [1280, 1920, 2560]

function sources(item: BackdropPhoto) {
  if (!item.sizable) return { src: item.src, srcset: undefined }
  const sized = (width: number) => `${item.src}${item.src.includes('?') ? '&' : '?'}w=${width}&q=80&fm=jpg&fit=max`
  return { src: sized(1920), srcset: WIDTHS.map(width => `${sized(width)} ${width}w`).join(', ') }
}

let nextId = 1
const layers = ref<Layer[]>(photo.value ? [{ id: 0, photo: photo.value, fade: false }] : [])

watch(photo, (next) => {
  if (!next) {
    layers.value = []
    return
  }
  const preload = new Image()
  const { src, srcset } = sources(next)
  preload.sizes = '100vw'
  if (srcset) preload.srcset = srcset
  preload.src = src
  // Shown even if decoding fails, so a broken image doesn't freeze the last one
  preload.decode().catch(() => {}).finally(() => {
    if (photo.value !== next) return
    layers.value = [...layers.value.slice(-1), { id: nextId++, photo: next, fade: true }]
  })
})

// The new photo has covered the old one
function settle(id: number) {
  layers.value = layers.value.filter(layer => layer.id >= id)
}

// Credit and hints only on the dashboard, not over Settings
const route = useRoute()
const onDashboard = computed(() => route.path === '/')
const credit = computed(() => layers.value.at(-1)?.photo.credit ?? null)
</script>

<template>
  <div class="photo-backdrop" aria-hidden="true">
    <img
      v-for="layer in layers"
      :key="layer.id"
      class="photo-backdrop__image"
      :class="{ 'photo-backdrop__image--fade': layer.fade }"
      :style="{ backgroundColor: layer.photo.color ?? undefined }"
      v-bind="sources(layer.photo)"
      sizes="100vw"
      alt=""
      v-show="!layer.failed"
      @animationend="settle(layer.id)"
      @error="layer.failed = true"
    >
    <div class="photo-backdrop__scrim" />
  </div>
  <p v-if="onDashboard && credit" class="photo-backdrop__credit">
    Photo by <a :href="credit.authorUrl">{{ credit.author }}</a> on <a :href="credit.url">Unsplash</a>
  </p>
  <p v-else-if="onDashboard && !layers.length" class="photo-backdrop__credit">
    No background photo yet. Choose one in Settings &gt; Appearance.
  </p>
</template>

<style scoped>
/* Same layer as the sky canvas: above the page colour, below everything */
.photo-backdrop {
  position: fixed;
  inset: 0;
  z-index: -9;
  pointer-events: none;
  overflow: hidden;
}

.photo-backdrop__image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.photo-backdrop__image--fade {
  animation: photo-backdrop-in 2s ease forwards;
}

@keyframes photo-backdrop-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .photo-backdrop__image--fade {
    animation-duration: 1ms;
  }
}

/* Keeps text readable on any photo: darker where the text column is */
.photo-backdrop__scrim {
  position: absolute;
  inset: 0;
  background: var(--photo-scrim);
}

@media (width < 48rem) {
  .photo-backdrop__scrim {
    background: var(--photo-scrim-narrow);
  }
}

/* Unsplash's required credit, small in the bottom-left corner, below the
   side panel */
.photo-backdrop__credit {
  position: fixed;
  left: 1.5rem;
  bottom: 0.4rem;
  z-index: 1;
  font-size: var(--text-xs);
  color: var(--ink-60);
  text-shadow: var(--photo-text-shadow);

  a {
    color: inherit;
    text-decoration: underline;
    text-decoration-color: var(--ink-30);
  }
}
</style>
