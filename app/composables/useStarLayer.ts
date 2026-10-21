import type { SkyRenderer } from '~/composables/useSkyRenderer'
const STAR_COUNT = 450

const VERT = `
  attribute vec2 a_pos;
  attribute float a_size;
  attribute float a_phase;
  uniform float u_pixel_ratio;
  uniform float u_size_scale;
  varying float v_phase;
  void main() {
    gl_Position = vec4(a_pos, 0.0, 1.0);
    gl_PointSize = a_size * u_size_scale * u_pixel_ratio;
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


function starOpacity(hour: number): number {
  const h = ((hour % 24) + 24) % 24
  if (h >= 9 && h < 16) return 0
  if (h >= 22 || h < 4) return 1
  if (h >= 4 && h < 9) return 1 - smoothstep(4, 9, h)
  return smoothstep(16, 21, h)
}

export interface StarLayerSettings {
  hour: number
  opacityMult: number
  twinkleSpeed: number
  sizeScale: number
}

// Registers this layer with the sky renderer. Renders no DOM, so it's a
// composable rather than a component: an empty component template is a
// comment in dev but nothing in production SSR, which broke hydration (#2).
export function useStarLayer(renderer: SkyRenderer, source: () => StarLayerSettings) {
  const settings = computed(source)

  const opacity = computed(() => starOpacity(settings.value.hour) * settings.value.opacityMult)

  // Full CSS resolution so points stay crisp (450 points is cheap); 10fps is
  // plenty for a slow twinkle. Fully stopped in daylight.
  useSkyLayer(renderer, {
    order: 0,
    vertex: VERT,
    fragment: FRAG,
    resolution: 1,
    fps: 10,
    visible: () => opacity.value > 0.001,
    setup: ({ gl, program, uniform }) => {
      const aPos = gl.getAttribLocation(program, 'a_pos')
      const aSize = gl.getAttribLocation(program, 'a_size')
      const aPhase = gl.getAttribLocation(program, 'a_phase')
      const uTime = uniform('u_time')
      const uOpacity = uniform('u_opacity')
      const uTwinkleSpeed = uniform('u_twinkle_speed')
      const uSizeScale = uniform('u_size_scale')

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

      function bindAttribute(buffer: WebGLBuffer, location: number, size: number) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.enableVertexAttribArray(location)
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0)
      }

      const posBuffer = makeBuffer(positions)
      const sizeBuffer = makeBuffer(sizes)
      const phaseBuffer = makeBuffer(phases)

      return {
        draw: (time) => {
          gl.uniform1f(uTime, time)
          gl.uniform1f(uOpacity, opacity.value)
          gl.uniform1f(uTwinkleSpeed, settings.value.twinkleSpeed)
          gl.uniform1f(uSizeScale, settings.value.sizeScale)
          bindAttribute(posBuffer, aPos, 2)
          bindAttribute(sizeBuffer, aSize, 1)
          bindAttribute(phaseBuffer, aPhase, 1)
          gl.drawArrays(gl.POINTS, 0, STAR_COUNT)
        },
        dispose: () => {
          gl.deleteBuffer(posBuffer)
          gl.deleteBuffer(sizeBuffer)
          gl.deleteBuffer(phaseBuffer)
        },
      }
    },
  })
}
