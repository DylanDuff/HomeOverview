<script setup lang="ts">
// Paper's landscape: hills, clouds and a sun or moon as layers of cut
// paper, scrolling with the page. Colours follow the real daylight. Each
// layer's shadow is the same shape again, nudged up, rather than an SVG
// blur, which the frame would have to work out again as it scrolls.
// `foot` stands the hills along the bottom of the screen (night layout).
const props = defineProps<{ foot?: boolean }>()

const CLOUDS = [
  'M800 128c-8-26 20-44 42-30 12-30 58-28 66 4 26-8 46 12 38 30z',
  'M476 74c-6-18 14-30 30-20 9-21 41-19 47 3 18-6 33 8 27 21z',
]
const HILLS = [
  'M0 220C140 130 300 150 430 205S720 130 880 170s260 40 400-20V360H0z',
  'M0 262c120-50 260-30 380 6s260-50 420-34 300 60 480-24V360H0z',
  'M0 292c180 30 300-34 470-12s280 36 430 8 260-22 380 14V360H0z',
  'M0 322c200-26 380 14 600-4s420-22 680 6v40H0z',
]

const daylight = useDaylight()
const light = computed(() => (props.foot ? 'night' : daylight.value))
</script>

<template>
  <div class="paper-scene" :class="[`paper-scene--${light}`, { 'paper-scene--foot': foot }]" aria-hidden="true">
    <span class="paper-scene__orb" />
    <svg class="paper-scene__land" viewBox="0 0 1280 360" preserveAspectRatio="xMidYMax slice">
      <g v-for="(shape, index) in [...CLOUDS, ...HILLS]" :key="shape" :class="index < CLOUDS.length ? 'paper-scene__cloud' : `paper-scene__hill paper-scene__hill--${index - CLOUDS.length}`">
        <path class="paper-scene__shadow" :d="shape" transform="translate(0 -7)" />
        <path class="paper-scene__shadow" :d="shape" transform="translate(0 -3)" />
        <path :d="shape" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
.paper-scene {
  --sky: rgb(191, 224, 230);
  --orb: rgb(239, 106, 76);
  --orb-ring: rgb(249, 217, 124);
  --orb-halo: rgb(211, 235, 236);
  --cloud: rgb(255, 253, 249);
  --hill-0: rgb(169, 205, 176);
  --hill-1: rgb(116, 171, 140);
  --hill-2: rgb(66, 128, 108);
  position: absolute;
  z-index: -1;
  top: 0;
  left: 0;
  right: 0;
  height: 22.5rem;
  overflow: hidden;
  background: var(--sky);
}

.paper-scene--dusk {
  --sky: rgb(244, 199, 164);
  --orb: rgb(217, 78, 58);
  --orb-ring: rgb(244, 150, 92);
  --orb-halo: rgb(248, 214, 176);
  --cloud: rgb(255, 236, 220);
  --hill-0: rgb(196, 160, 150);
  --hill-1: rgb(140, 122, 134);
  --hill-2: rgb(84, 88, 116);
}

.paper-scene--night {
  --sky: rgb(44, 56, 92);
  --orb: rgb(250, 238, 200);
  --orb-ring: rgb(92, 106, 146);
  --orb-halo: rgb(62, 75, 114);
  --cloud: rgb(78, 91, 130);
  --hill-0: rgb(58, 86, 110);
  --hill-1: rgb(44, 72, 92);
  --hill-2: rgb(32, 56, 74);
}

.paper-scene__land {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

/* Discs of card, one on another */
.paper-scene__orb {
  position: absolute;
  top: 2.5rem;
  left: calc(50% + 0.5rem);
  width: 7rem;
  height: 7rem;
  border-radius: 50%;
  background: var(--orb);
  box-shadow: 0 -3px 0 0 rgba(60, 50, 20, 0.16), 0 0 0 2rem var(--orb-ring), 0 -3px 0 2rem rgba(60, 50, 20, 0.12), 0 0 0 3.9rem var(--orb-halo), 0 -3px 0 3.9rem rgba(60, 50, 20, 0.08);
}

.paper-scene__shadow {
  fill: rgba(60, 50, 20, 0.09);
}

.paper-scene__cloud path:last-child {
  fill: var(--cloud);
}

.paper-scene__hill--0 path:last-child {
  fill: var(--hill-0);
}

.paper-scene__hill--1 path:last-child {
  fill: var(--hill-1);
}

.paper-scene__hill--2 path:last-child {
  fill: var(--hill-2);
}

/* The nearest sheet is the page itself */
.paper-scene__hill--3 path:last-child {
  fill: var(--page-bg);
}

.paper-scene--foot {
  height: 100%;

  .paper-scene__land {
    top: auto;
    height: 18rem;
  }

  .paper-scene__orb {
    top: 3.2rem;
    left: 3.2rem;
    width: 4.75rem;
    height: 4.75rem;
  }

  .paper-scene__cloud {
    display: none;
  }

  .paper-scene__hill--3 path:last-child {
    fill: rgb(23, 42, 58);
  }
}

@container (width < 42rem) {
  .paper-scene {
    height: 18rem;
  }

  .paper-scene__orb {
    top: 3.5rem;
    left: 70%;
    width: 4.5rem;
    height: 4.5rem;
  }

  .paper-scene--foot {
    height: 100%;

    .paper-scene__orb {
      top: 3rem;
      left: 3rem;
      width: 3rem;
      height: 3rem;
    }
  }
}
</style>
