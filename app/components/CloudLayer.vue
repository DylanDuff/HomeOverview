<script setup lang="ts">
import { hexToUnitRgb, type GradientColors } from '~/composables/useTimeGradient'

const props = withDefaults(
  defineProps<{
    hour?: number
    opacity?: number
    coverage?: number
    speed?: number
    scale?: number
    altoOpacity?: number
    stratusOpacity?: number
    skyColors: GradientColors
  }>(),
  { hour: 12, opacity: 0.7, coverage: 0.5, speed: 1.0, scale: 1.0, altoOpacity: 0.0, stratusOpacity: 0.0 },
)

const canvas = ref<HTMLCanvasElement | null>(null)

// Converted once per gradient change rather than every frame
const skyRgb = computed(() => ({
  top: hexToUnitRgb(props.skyColors.top),
  mid: hexToUnitRgb(props.skyColors.mid),
  bottom: hexToUnitRgb(props.skyColors.bottom),
}))

const VERT = `
  attribute vec2 a_pos;
  void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`

// Four-layer cloud stack composited back-to-front:
//
//   Cirrus      — thin high wisps (FBM, horizontally stretched), always background
//   Altostratus — mid-level FBM layer, fills in coverage between cirrus and cumulus
//   Cumulus     — Worley puffs with directional lighting, main character clouds
//   Stratus     — large-scale uniform veil composited IN FRONT of everything;
//                 this is what makes overcast/stormy look like an actual grey ceiling
//                 rather than just bigger cumulus
//
// Presets drive altoOpacity and stratusOpacity independently from the cumulus
// coverage/opacity so each condition can build depth through layering rather
// than just scaling up the one cumulus layer.
const FRAG = `
  ${GLSL_HIGHP}

  uniform float u_time; // drift time, already scaled by speed on the JS side
  uniform float u_hour;
  uniform float u_opacity;
  uniform float u_coverage;
  uniform float u_scale;
  uniform float u_alto_opacity;
  uniform float u_stratus_opacity;
  uniform vec2  u_resolution;
  // Sky gradient (zenith, middle, horizon) — matches the CSS background
  uniform vec3  u_sky_top;
  uniform vec3  u_sky_mid;
  uniform vec3  u_sky_bottom;

  ${GLSL_NOISE}

  float worley(vec2 p) {
    vec2 i = floor(p);
    float md = 8.0;
    for (int x = -1; x <= 1; x++)
      for (int y = -1; y <= 1; y++) {
        vec2 cell = i + vec2(float(x), float(y));
        md = min(md, length(p - (cell + hash2(cell))));
      }
    return 1.0 - clamp(md, 0.0, 1.0);
  }

  float fbm(vec2 p) {
    float f = 0.0;
    f += 0.5000 * noise(p); p = ROT * p * 2.02;
    f += 0.2500 * noise(p); p = ROT * p * 2.01;
    f += 0.1250 * noise(p); p = ROT * p * 2.03;
    f += 0.0625 * noise(p);
    return f / 0.9375;
  }

  float cumulusDensity(vec2 p) {
    float wx = noise(p * 0.7) * 2.0 - 1.0;
    float wy = noise(p * 0.7 + vec2(4.3, 1.7)) * 2.0 - 1.0;
    float base = worley(p + 0.32 * vec2(wx, wy));
    base = pow(base, 0.65);
    return base * 0.68 + fbm(p * 3.2) * 0.32;
  }

  float cirrusDensity(vec2 p) {
    float wx = noise(p * 0.5) * 2.0 - 1.0;
    vec2 q = vec2(p.x * 1.7 + wx * 0.15, p.y * 0.65);
    return fbm(q);
  }

  float altostratusDensity(vec2 p) {
    float wx = noise(p * 0.45) * 2.0 - 1.0;
    float wy = noise(p * 0.45 + vec2(2.8, 6.1)) * 2.0 - 1.0;
    vec2 q = vec2(p.x * 1.25 + wx * 0.2, p.y * 0.80 + wy * 0.1);
    return fbm(q);
  }

  // Very large scale: FBM with minimal warp so it reads as a uniform ceiling
  float stratusDensity(vec2 p) {
    float w = noise(p * 0.28) * 2.0 - 1.0;
    return fbm(p + 0.12 * vec2(w, 0.0));
  }

  // Projects screen uv onto a flat cloud plane above the viewer: distance
  // grows toward the horizon (uv.y = 0), so clouds shrink and compress there.
  // x is centred so the projection converges symmetrically instead of
  // shearing everything away from the left edge.
  vec2 skyPlane(vec2 uv, float aspect) {
    float depth = 1.0 / (uv.y + 0.5);
    return vec2((uv.x - 0.5) * aspect * depth, depth);
  }

  // How much direct sunlight reaches the clouds. Clouds sit high enough to
  // stay lit for a while after ground-level sunset (18:00 on the scene scale).
  float sunlight(float h) {
    return smoothstep(5.0, 7.0, h) * (1.0 - smoothstep(18.3, 20.0, h));
  }

  // Peaks through civil/nautical twilight (scene 18-22 and 4-6) when the
  // horizon glow, not the sun or moon, is the brightest light source
  float twilightFactor(float h) {
    float dusk = smoothstep(17.5, 18.5, h) * (1.0 - smoothstep(20.5, 22.0, h));
    float dawn = smoothstep(3.5, 4.5, h) * (1.0 - smoothstep(6.0, 7.0, h));
    return max(dusk, dawn);
  }

  // Same stops as the CSS linear-gradient(to bottom, top, mid, bottom)
  vec3 skyAt(float y) {
    return y > 0.5
      ? mix(u_sky_mid, u_sky_top, (y - 0.5) * 2.0)
      : mix(u_sky_bottom, u_sky_mid, y * 2.0);
  }

  float warmFactor(float h) {
    float dawn = smoothstep(4.0, 6.5, h) * (1.0 - smoothstep(6.5, 9.5, h));
    float dusk = smoothstep(16.5, 18.5, h) * (1.0 - smoothstep(18.5, 21.0, h));
    return max(dawn, dusk);
  }

  // Over-composite b on top of a
  vec4 over(vec4 a, vec4 b) {
    float outA = b.a + a.a * (1.0 - b.a);
    vec3  outC = outA > 0.001
      ? (b.rgb * b.a + a.rgb * a.a * (1.0 - b.a)) / outA
      : vec3(0.0);
    return vec4(outC, outA);
  }

  void main() {
    vec2 uv  = gl_FragCoord.xy / u_resolution;
    float aspect = u_resolution.x / u_resolution.y;
    vec2 aUv = vec2(uv.x * aspect, uv.y);
    vec2 sky = skyPlane(uv, aspect);

    float t    = u_time;
    float h    = mod(u_hour, 24.0);
    float sun  = sunlight(h);
    float warm = warmFactor(h);

    // ── Lighting ──────────────────────────────────────────────────
    // Every layer is mix(ambient, light, shade). Ambient (shadow side) is
    // the sky itself, so clouds always share its hue instead of reading as
    // grey paint on top of it; in daylight it lifts toward a pale fill.
    // Key light: white sun by day, peach at golden hour, the horizon glow
    // through twilight, dim moonlit blue at night.
    float twilight = twilightFactor(h);
    vec3 sky      = skyAt(uv.y);
    vec3 sunCol   = mix(vec3(1.00, 1.00, 1.00), vec3(1.00, 0.84, 0.70), warm);
    vec3 dayAmb   = mix(vec3(0.82, 0.86, 0.93), vec3(0.80, 0.68, 0.72), warm);
    vec3 glowCol  = mix(u_sky_bottom, vec3(1.0), 0.35);
    vec3 nightKey = mix(vec3(0.24, 0.28, 0.40), glowCol, twilight);
    vec3 lightCol = mix(nightKey, sunCol, sun);
    vec3 ambient  = mix(sky * 1.08, dayAmb, sun);

    // ── Cirrus (highest altitude, back) ───────────────────────────
    float vertResistCi = smoothstep(0.60, 0.0, uv.y) * 0.26;
    vec2  pCi   = sky * 4.5 * u_scale + vec2(t * 0.008, t * 0.0013) + vec2(7.3, 3.1);
    float dCi   = cirrusDensity(pCi);
    float thrCi = mix(0.70, 0.50, u_coverage) + vertResistCi;
    float alphaCi = (1.0 - exp(-max(0.0, dCi - thrCi) * 7.0));
    alphaCi = pow(alphaCi, 0.80) * 0.50;
    vec3 colCi = mix(ambient, lightCol, 0.85);

    // ── Altostratus (mid-level, behind cumulus) ────────────────────
    float vertResistAl = smoothstep(0.45, 0.0, uv.y) * 0.18;
    vec2  pAl   = sky * 3.3 * u_scale + vec2(t * 0.006, t * 0.001) + vec2(3.5, 8.2);
    float dAl   = altostratusDensity(pAl);
    float thrAl = 0.44 + vertResistAl;
    float alphaAl = (1.0 - exp(-max(0.0, dAl - thrAl) * 9.0)) * u_alto_opacity;
    alphaAl *= smoothstep(0.0, 0.12, uv.y);
    vec3 colAl = mix(ambient, lightCol, 0.60);

    // ── Cumulus (low altitude, distinct puffs) ─────────────────────
    float vertResistFg = smoothstep(0.70, 0.0, uv.y) * 0.34;
    vec2  pFg   = sky * 2.7 * u_scale + vec2(t * 0.004, t * 0.0008);
    float dFg   = cumulusDensity(pFg);
    float dLit  = cumulusDensity(pFg + vec2(-0.025, 0.055));
    float thrFg = mix(0.67, 0.36, u_coverage) + vertResistFg;
    float alphaFg = 1.0 - exp(-max(0.0, dFg - thrFg) * 11.0);
    alphaFg = pow(alphaFg, 0.72);
    float lightBlock  = clamp(dLit - dFg + 0.04, 0.0, 1.0);
    float litFg       = clamp(1.0 - lightBlock * 0.80 - dFg * 0.14, 0.05, 1.0);
    float rimFg       = max(0.0, dLit - dFg) * 2.2;
    vec3 colFg = mix(ambient, lightCol, pow(litFg, 0.55));
    colFg += lightCol * rimFg * 0.18;
    colFg  = clamp(colFg, 0.0, 1.0);

    // ── Stratus (uniform ceiling, composited in front) ─────────────
    // Large scale, minimal warp — reads as a continuous veil rather than
    // distinct cloud shapes. Being in front means it progressively mutes
    // the layers below as stratusOpacity rises toward overcast/stormy.
    float perspSt = 0.85 * u_scale;
    vec2  pSt   = aUv * perspSt + vec2(t * 0.003, t * 0.0005) + vec2(12.0, 5.0);
    float dSt   = stratusDensity(pSt);
    float alphaSt = (1.0 - exp(-max(0.0, dSt - 0.36) * 7.0)) * u_stratus_opacity;
    alphaSt *= smoothstep(0.0, 0.08, uv.y);
    // Mostly ambient and dimmed: the underside of a thick deck gets little
    // direct light, which is what makes overcast feel heavy
    vec3 colSt = mix(ambient, lightCol, 0.30) * 0.82;

    // ── Composite back → front: cirrus → alto → cumulus → stratus ──
    vec4 result = vec4(colCi, alphaCi);
    result = over(result, vec4(colAl, alphaAl));
    result = over(result, vec4(colFg, alphaFg));
    result = over(result, vec4(colSt, alphaSt));

    result.a *= smoothstep(0.0, 0.07, uv.y);

    gl_FragColor = vec4(result.rgb, result.a * u_opacity);
  }
`

// Keeps the drift uniform small enough for float precision on long-running
// displays. Wrapping causes one pattern jump roughly every day at speed 1.
const DRIFT_WRAP = 86_400

let cleanup: (() => void) | null = null

onMounted(() => {
  const el = canvas.value!
  const gl = el.getContext('webgl', { alpha: true, premultipliedAlpha: false })
  if (!gl) return

  function compileShader(type: number, src: string): WebGLShader {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, src.trim())
    gl.compileShader(shader)
    return shader
  }

  const vert = compileShader(gl.VERTEX_SHADER, VERT)
  const frag = compileShader(gl.FRAGMENT_SHADER, FRAG)
  const program = gl.createProgram()!
  gl.attachShader(program, vert)
  gl.attachShader(program, frag)
  gl.linkProgram(program)
  gl.useProgram(program)

  const aPos           = gl.getAttribLocation(program, 'a_pos')
  const uTime          = gl.getUniformLocation(program, 'u_time')
  const uHour          = gl.getUniformLocation(program, 'u_hour')
  const uOpacity       = gl.getUniformLocation(program, 'u_opacity')
  const uCoverage      = gl.getUniformLocation(program, 'u_coverage')
  const uScale         = gl.getUniformLocation(program, 'u_scale')
  const uAltoOpacity   = gl.getUniformLocation(program, 'u_alto_opacity')
  const uStratusOpacity = gl.getUniformLocation(program, 'u_stratus_opacity')
  const uResolution    = gl.getUniformLocation(program, 'u_resolution')
  const uSkyTop        = gl.getUniformLocation(program, 'u_sky_top')
  const uSkyMid        = gl.getUniformLocation(program, 'u_sky_mid')
  const uSkyBottom     = gl.getUniformLocation(program, 'u_sky_bottom')

  const quadVerts = new Float32Array([
    -1, -1,   1, -1,  -1,  1,
    -1,  1,   1, -1,   1,  1,
  ])
  const quadBuffer = gl.createBuffer()!
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW)

  gl.enable(gl.BLEND)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
  gl.clearColor(0, 0, 0, 0)

  function resize() {
    const dpr = window.devicePixelRatio || 1
    el.width  = window.innerWidth  * dpr
    el.height = window.innerHeight * dpr
    el.style.width  = `${window.innerWidth}px`
    el.style.height = `${window.innerHeight}px`
    gl.viewport(0, 0, el.width, el.height)
    gl.uniform2f(uResolution, el.width, el.height)
  }

  resize()
  window.addEventListener('resize', resize)

  let rafId: number
  let lastTs: number | null = null
  let drift = 0

  function draw(ts: number) {
    rafId = requestAnimationFrame(draw)
    // Integrate speed per frame: multiplying total elapsed time by speed in the
    // shader made every speed change jump the clouds by (elapsed × Δspeed).
    // Cap the step so a backgrounded tab doesn't lurch forward on return.
    const delta = lastTs === null ? 0 : Math.min((ts - lastTs) / 1000, 0.1)
    lastTs = ts
    drift = (drift + delta * props.speed) % DRIFT_WRAP

    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(uTime,           drift)
    gl.uniform1f(uHour,           props.hour)
    gl.uniform1f(uOpacity,        props.opacity)
    gl.uniform1f(uCoverage,       props.coverage)
    gl.uniform1f(uScale,          props.scale)
    gl.uniform1f(uAltoOpacity,    props.altoOpacity)
    gl.uniform1f(uStratusOpacity, props.stratusOpacity)
    gl.uniform3f(uSkyTop,         ...skyRgb.value.top)
    gl.uniform3f(uSkyMid,         ...skyRgb.value.mid)
    gl.uniform3f(uSkyBottom,      ...skyRgb.value.bottom)

    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
    gl.enableVertexAttribArray(aPos)
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }

  rafId = requestAnimationFrame(draw)

  cleanup = () => {
    cancelAnimationFrame(rafId)
    window.removeEventListener('resize', resize)
    gl.deleteBuffer(quadBuffer)
    gl.deleteProgram(program)
    gl.deleteShader(vert)
    gl.deleteShader(frag)
  }
})

onBeforeUnmount(() => cleanup?.())
</script>

<template>
  <canvas ref="canvas" class="clouds" />
</template>

<style scoped>
.clouds {
  position: fixed;
  inset: 0;
  z-index: -8;
  pointer-events: none;
}
</style>
