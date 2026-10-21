<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    hour?: number
    opacity?: number
    phase?: number
  }>(),
  { hour: 0, opacity: 0.85, phase: 0.5 },
)

const canvas = ref<HTMLCanvasElement | null>(null)

const VERT = `
  attribute vec2 a_pos;
  void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`

// Moon rendered as a WebGL full-screen quad.
//
// Phase terminator math:
//   phase 0.0 = new moon (fully dark)
//   phase 0.25 = first quarter (right half lit)
//   phase 0.5  = full moon
//   phase 0.75 = last quarter (left half lit)
//   phase 1.0  = new moon again
//
//   At each row y the disk spans x in [-xr, xr] where xr = sqrt(1 - y^2).
//   The terminator sits at x = cos(phase * 2PI) * xr.
//   Waxing (phase < 0.5): lit where coord.x > termX  (right side).
//   Waning (phase >= 0.5): lit where coord.x < -termX (left side).
//     At phase=0.5, termX = cos(PI)*xr = -xr, so -termX = xr,
//     and coord.x < xr is the whole disk — full moon. Correct.
//
// Arc position follows the phase: transit (highest point) is at
// 12h + phase * 24h, so a new moon transits with the sun at noon, first
// quarter at 18h, full at midnight, last quarter at 6h. It's up for ~12h
// centred on transit: rising east (right), setting west (left). In daylight
// it shows as a pale, glowless "daytime moon".
// Surface texture: two-octave FBM for subtle maria-like variation.
// Glow: exponential falloff scaled by sin(phase*PI) — peaks at full.
const FRAG = `
  ${GLSL_HIGHP}

  uniform float u_time;
  uniform float u_hour;
  uniform float u_opacity;
  uniform float u_phase;
  uniform vec2  u_resolution;

  const float PI = 3.14159265;

  ${GLSL_NOISE}

  float fbm(vec2 p) {
    float f = 0.0;
    f += 0.500 * noise(p); p = ROT * p * 2.02;
    f += 0.250 * noise(p); p = ROT * p * 2.01;
    f += 0.125 * noise(p);
    return f / 0.875;
  }

  // 1.0 on the lit side of the terminator, 0.0 on the dark side.
  float moonLit(vec2 coord, float phase) {
    float xr   = sqrt(max(0.0, 1.0 - coord.y * coord.y));
    float termX = cos(phase * 2.0 * PI) * xr;
    float edge  = 0.04;
    if (phase < 0.5) {
      return smoothstep(termX - edge, termX + edge, coord.x);
    } else {
      return smoothstep(-termX + edge, -termX - edge, coord.x);
    }
  }

  void main() {
    vec2  uv     = gl_FragCoord.xy / u_resolution;
    float aspect = u_resolution.x / u_resolution.y;
    vec2  aUv    = vec2(uv.x * aspect, uv.y);

    float h = mod(u_hour, 24.0);

    // Sky darkness: 1 at night, 0 in full day (fade 17.5-19h and 5-6.5h)
    float skyDark;
    if (h < 7.0) {
      skyDark = 1.0 - smoothstep(5.0, 6.5, h);
    } else if (h >= 17.0) {
      skyDark = smoothstep(17.5, 19.0, h);
    } else {
      skyDark = 0.0;
    }

    // 0 at rise, 0.5 at transit, 1 at set; outside [0, 1] it's below the horizon
    float rise  = mod(6.0 + u_phase * 24.0, 24.0);
    float moonT = mod(h - rise, 24.0) / 12.0;
    float aboveHorizon = smoothstep(0.0, 0.03, moonT) * smoothstep(1.0, 0.97, moonT);
    moonT = clamp(moonT, 0.0, 1.0);
    float moonElev = sin(PI * moonT);

    // New moon edges invisible; fade smoothly from/to dark
    float phaseVis = smoothstep(0.0, 0.06, u_phase) * smoothstep(1.0, 0.94, u_phase);

    // Daytime moon is a washed-out ghost of itself
    float totalOpacity = aboveHorizon * mix(0.35, 1.0, skyDark) * u_opacity * phaseVis;
    if (totalOpacity < 0.001) {
      gl_FragColor = vec4(0.0);
      return;
    }
    vec2 moonPos = vec2(
      aspect * mix(0.92, 0.08, moonT),
      0.05 + moonElev * 0.86
    );

    float moonR  = 0.040;
    vec2  toMoon = aUv - moonPos;
    float dist   = length(toMoon);

    if (dist > moonR * 14.0) {
      gl_FragColor = vec4(0.0);
      return;
    }

    vec2  moonCoord = toMoon / moonR;
    float diskDist  = length(moonCoord);

    float lit  = moonLit(moonCoord, u_phase);
    float disk = smoothstep(1.0, 0.93, diskDist);

    // Surface texture: subtle FBM variation on the lit face (simulates maria)
    float tex = fbm(moonCoord * 2.8 + vec2(4.2, 1.7)) * 0.18
              + fbm(moonCoord * 5.5 + vec2(9.1, 3.4)) * 0.07;

    // Colours — warm near horizon, cool-white at zenith
    vec3 litCol  = mix(vec3(1.00, 0.96, 0.78), vec3(0.93, 0.95, 1.00), moonElev);
    litCol      *= 0.92 + tex * lit;
    litCol       = clamp(litCol, 0.0, 1.0);
    // Dark side: faint earthshine, mostly transparent so the sky shows through
    vec3 darkCol = vec3(0.16, 0.19, 0.28);

    vec3 moonCol = mix(darkCol, litCol, lit);

    // Rim highlight on the lit limb
    float rim = smoothstep(0.70, 1.0, diskDist) * (1.0 - smoothstep(0.90, 1.0, diskDist)) * lit * 0.40;
    moonCol += litCol * rim;

    // Atmospheric glow — proportional to lit area, peaks at full moon
    // sin(phase * PI): 0 at new, 1 at full, 0 at new again
    float litFrac = sin(u_phase * PI);
    float glow1   = exp(-dist / (moonR * 2.5)) * 0.45 * litFrac * skyDark;
    float glow2   = exp(-dist / (moonR * 7.0)) * 0.20 * litFrac * skyDark;
    vec3  glowCol = mix(vec3(1.00, 0.97, 0.85), vec3(0.88, 0.92, 1.00), moonElev);

    // Composite: glow first, moon disk over the top
    vec3  col   = glowCol * (glow1 + glow2);
    float alpha = clamp(glow1 * 0.75 + glow2 * 0.45, 0.0, 1.0);

    // Earthshine on the dark side only shows against a dark sky
    float diskAlpha = disk * mix(0.12 * skyDark, 1.0, lit);
    col   = mix(col, moonCol, diskAlpha);
    alpha = alpha + diskAlpha * (1.0 - alpha);

    gl_FragColor = vec4(col, alpha * totalOpacity);
  }
`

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

  const aPos        = gl.getAttribLocation(program, 'a_pos')
  const uTime       = gl.getUniformLocation(program, 'u_time')
  const uHour       = gl.getUniformLocation(program, 'u_hour')
  const uOpacity    = gl.getUniformLocation(program, 'u_opacity')
  const uPhase      = gl.getUniformLocation(program, 'u_phase')
  const uResolution = gl.getUniformLocation(program, 'u_resolution')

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

  function draw(ts: number) {
    rafId = requestAnimationFrame(draw)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(uTime,    ts / 1000)
    gl.uniform1f(uHour,    props.hour)
    gl.uniform1f(uOpacity, props.opacity)
    gl.uniform1f(uPhase,   props.phase)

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
  <canvas ref="canvas" class="moon" />
</template>

<style scoped>
.moon {
  position: fixed;
  inset: 0;
  z-index: -9;
  pointer-events: none;
}
</style>
