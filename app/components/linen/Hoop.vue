<script setup lang="ts">
// The weather now, embroidered in a wooden hoop: temperature and
// conditions over a wreath of leaves and flowers. Static SVG.
const { current } = useForecast()

const RADIUS = 138
const STITCHES = 17
const FLOWER_COLOURS = ['var(--clay)', 'var(--dusk)', 'var(--amber)', 'var(--clay)']
const LEAF_COLOURS = ['var(--leaf)', 'var(--leaf-light)', 'var(--leaf-dark)']

// Round the bottom of the hoop, right to left: every fourth is a flower,
// the rest leaves turned to either side of the stem
const wreath = Array.from({ length: STITCHES }, (_, index) => {
  const angle = 20 + (index * 140) / (STITCHES - 1)
  const radians = (angle * Math.PI) / 180
  const flower = index % 4 === 2
  return {
    flower,
    colour: flower ? FLOWER_COLOURS[Math.floor(index / 4)] : LEAF_COLOURS[index % 3],
    // Rounded so the server's and the browser's markup match
    transform: `translate(${(190 + RADIUS * Math.cos(radians)).toFixed(1)} ${(190 + RADIUS * Math.sin(radians)).toFixed(1)}) rotate(${flower ? 0 : Math.round(angle) + (index % 2 ? 125 : 55)}) scale(${flower ? 1.1 : 0.85})`,
  }
})
</script>

<template>
  <div v-if="current" class="linen-hoop">
    <svg class="linen-hoop__frame" viewBox="0 -20 380 400" aria-hidden="true">
      <ellipse cx="192" cy="198" rx="184" ry="180" fill="var(--sewn-shadow)" />
      <circle cx="190" cy="190" r="180" fill="var(--surface)" />
      <g fill="none">
        <circle cx="190" cy="190" r="174" stroke="var(--wood)" stroke-width="13" />
        <circle cx="190" cy="190" r="168" stroke="var(--wood-dark)" stroke-width="1.5" />
        <circle cx="190" cy="190" r="180" stroke="var(--wood-dark)" stroke-width="1.5" />
        <!-- The stem -->
        <circle cx="190" cy="190" :r="RADIUS" stroke="var(--leaf)" stroke-width="3" stroke-dasharray="7 4 7 4 7 4 7 4" pathLength="720" class="linen-hoop__stem" />
      </g>
      <rect x="172" y="-8" width="36" height="22" rx="4" fill="var(--wood-dark)" />
      <rect x="164" y="-2" width="52" height="7" rx="3.5" fill="var(--gold)" />
      <g v-for="stitch in wreath" :key="stitch.transform" :transform="stitch.transform" :style="{ color: stitch.colour }">
        <LinenFlower v-if="stitch.flower" />
        <path v-else class="linen-hoop__leaf" d="M0 0H34M0 0 6-7M3 0 12-9M8 0 19-10M13 0 26-9M18 0 31-6M0 0 6 7M3 0 12 9M8 0 19 10M13 0 26 9M18 0 31 6" />
      </g>
    </svg>
    <p class="linen-hoop__weather">
      <WeatherIcon :condition="current.weather[0]!" :pod="current.sys.pod" :size="36" class="linen-hoop__icon" />
      <strong class="linen-hoop__temp">{{ Math.round(current.main.temp) }}°</strong>
      <em class="linen-hoop__condition">{{ current.weather[0]!.description }}</em>
    </p>
  </div>
</template>

<style scoped>
.linen-hoop {
  position: relative;
  aspect-ratio: 380 / 400;
  container-type: inline-size;
}

.linen-hoop__frame {
  display: block;
  width: 100%;
  height: 100%;
}

/* Only the wreath's stretch of the circle, 20 to 160 degrees of 360 */
.linen-hoop__stem {
  clip-path: inset(68% 0 0 0);
}

.linen-hoop__leaf {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.6;
  stroke-linecap: round;
}

.linen-hoop__weather {
  position: absolute;
  inset: 17% 12% auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  font-family: var(--font-display);
  text-align: center;
  color: var(--ink-100);
}

.linen-hoop__icon {
  font-size: 13cqw !important;
  color: var(--gold);
}

.linen-hoop__temp {
  /* The degree sign hangs outside, so the figures sit centred */
  padding-left: 0.2em;
  font-size: 28cqw;
  font-weight: 500;
  line-height: 0.95;
  letter-spacing: -0.03em;
  font-variant-numeric: lining-nums;
}

.linen-hoop__condition {
  font-size: 8cqw;
  font-weight: 600;
  line-height: 1.05;
}
</style>
