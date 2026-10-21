<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    hour: number
    opacityMult?: number
    twinkleSpeed?: number
    sizeScale?: number
  }>(),
  { opacityMult: 1, twinkleSpeed: 2, sizeScale: 1 },
)

const canvas = ref<HTMLCanvasElement | null>(null)

const STAR_COUNT = 450

const VERT = `
  attribute vec2 a_pos;
  attribute float a_size;
  attribute float a_phase;
  uniform float u_dpr;
  uniform float u_size_scale;
  varying float v_phase;
  void main() {
    gl_Position = vec4(a_pos, 0.0, 1.0);
    gl_PointSize = a_size * u_size_scale * u_dpr;
    v_phase = a_phase;
  }
`

const FRAG = `
  precision mediump float;
  uniform float u_time;
  uniform float u_opacity;
  uniform float u_twinkle_speed;
  varying float v_phase;
  void main() {
    vec2 coord = gl_PointCoord - vec2(0.5);
    float dist = length(coord);
    if (dist > 0.5) discard;
    float edge = smoothstep(0.5, 0.05, dist);
    float twinkle = 0.75 + 0.25 * sin(u_time * u_twinkle_speed + v_phase);
    // Soft glow corona beyond the sharp core
    float glow = exp(-dist * 6.0) * 0.5;
    float brightness = clamp(edge + glow, 0.0, 1.0);
    gl_FragColor = vec4(1.0, 1.0, 1.0, brightness * twinkle * u_opacity);
  }
`

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function starOpacity(hour: number): number {
  const h = ((hour % 24) + 24) % 24
  if (h >= 9 && h < 16) return 0
  if (h >= 22 || h < 4) return 1
  if (h >= 4 && h < 9) return 1 - smoothstep(4, 9, h)
  return smoothstep(16, 21, h)
}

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

  const aPos = gl.getAttribLocation(program, 'a_pos')
  const aSize = gl.getAttribLocation(program, 'a_size')
  const aPhase = gl.getAttribLocation(program, 'a_phase')
  const uDpr = gl.getUniformLocation(program, 'u_dpr')
  const uTime = gl.getUniformLocation(program, 'u_time')
  const uOpacity = gl.getUniformLocation(program, 'u_opacity')
  const uTwinkleSpeed = gl.getUniformLocation(program, 'u_twinkle_speed')
  const uSizeScale = gl.getUniformLocation(program, 'u_size_scale')

  const positions = new Float32Array(STAR_COUNT * 2)
  const sizes = new Float32Array(STAR_COUNT)
  const phases = new Float32Array(STAR_COUNT)

  for (let i = 0; i < STAR_COUNT; i++) {
    positions[i * 2] = Math.random() * 2 - 1
    positions[i * 2 + 1] = Math.random() * 2 - 1
    sizes[i] = 0.8 + Math.random() * 2.2
    phases[i] = Math.random() * Math.PI * 2
  }

  function makeBuffer(data: Float32Array): WebGLBuffer {
    const buf = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    return buf
  }

  const posBuffer = makeBuffer(positions)
  const sizeBuffer = makeBuffer(sizes)
  const phaseBuffer = makeBuffer(phases)

  gl.enable(gl.BLEND)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
  gl.clearColor(0, 0, 0, 0)

  function resize() {
    const dpr = window.devicePixelRatio || 1
    el.width = window.innerWidth * dpr
    el.height = window.innerHeight * dpr
    el.style.width = `${window.innerWidth}px`
    el.style.height = `${window.innerHeight}px`
    gl.viewport(0, 0, el.width, el.height)
    gl.uniform1f(uDpr, dpr)
  }

  resize()
  window.addEventListener('resize', resize)

  let rafId: number

  function draw(ts: number) {
    rafId = requestAnimationFrame(draw)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(uTime, ts / 1000)
    gl.uniform1f(uOpacity, starOpacity(props.hour) * props.opacityMult)
    gl.uniform1f(uTwinkleSpeed, props.twinkleSpeed)
    gl.uniform1f(uSizeScale, props.sizeScale)

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer)
    gl.enableVertexAttribArray(aPos)
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

    gl.bindBuffer(gl.ARRAY_BUFFER, sizeBuffer)
    gl.enableVertexAttribArray(aSize)
    gl.vertexAttribPointer(aSize, 1, gl.FLOAT, false, 0, 0)

    gl.bindBuffer(gl.ARRAY_BUFFER, phaseBuffer)
    gl.enableVertexAttribArray(aPhase)
    gl.vertexAttribPointer(aPhase, 1, gl.FLOAT, false, 0, 0)

    gl.drawArrays(gl.POINTS, 0, STAR_COUNT)
  }

  rafId = requestAnimationFrame(draw)

  cleanup = () => {
    cancelAnimationFrame(rafId)
    window.removeEventListener('resize', resize)
    gl.deleteBuffer(posBuffer)
    gl.deleteBuffer(sizeBuffer)
    gl.deleteBuffer(phaseBuffer)
    gl.deleteProgram(program)
    gl.deleteShader(vert)
    gl.deleteShader(frag)
  }
})

onBeforeUnmount(() => cleanup?.())
</script>

<template>
  <canvas ref="canvas" class="stars" />
</template>

<style scoped>
.stars {
  position: fixed;
  inset: 0;
  z-index: -9;
  pointer-events: none;
}
</style>
