import type { InjectionKey, MaybeRefOrGetter, Ref } from 'vue'

export interface ShaderContext {
  gl: WebGLRenderingContext
  program: WebGLProgram
  uniform: (name: string) => WebGLUniformLocation | null
  // Binds a_pos to a full-screen quad and draws it (for fragment-only layers)
  drawQuad: () => void
}

// time: seconds since the layer was built. delta: seconds since its last draw
export type ShaderDraw = (time: number, delta: number) => void

export interface SkyLayerOptions {
  vertex: string
  fragment: string
  // Stacking order, low to high (back to front)
  order: number
  // Layer buffer pixels per CSS pixel. Below 1 renders a smaller texture that
  // is upscaled (bilinear) when composited. Device pixel ratio is ignored.
  resolution: number
  // Frame cap for this layer; slow layers don't need 60fps
  fps: number
  // While false the layer is skipped entirely and dropped from the composite
  visible: MaybeRefOrGetter<boolean>
  // Runs once the GL program exists; returns the per-frame draw
  setup: (context: ShaderContext) => { draw: ShaderDraw, dispose?: () => void }
}

interface BuiltLayer {
  program: WebGLProgram
  shaders: WebGLShader[]
  texture: WebGLTexture
  framebuffer: WebGLFramebuffer
  aPos: number
  uResolution: WebGLUniformLocation | null
  uPixelRatio: WebGLUniformLocation | null
  draw: ShaderDraw
  dispose?: () => void
  width: number
  height: number
  bornTs: number | null
  lastDrawTs: number | null
}

interface RegisteredLayer {
  options: SkyLayerOptions
  built: BuiltLayer | null
}

interface SkyRenderer {
  register: (options: SkyLayerOptions) => () => void
}

const SKY_RENDERER: InjectionKey<SkyRenderer> = Symbol('sky-renderer')

const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1])

const BLIT_VERT = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`

// Layer textures hold exactly what each layer's own canvas used to hold:
// straight-alpha output blended SRC_ALPHA/ONE_MINUS_SRC_ALPHA onto clear,
// i.e. (rgb·a, a²). The browser composited those canvases as unpremultiplied,
// so emitting premultiplied (rgb·alpha, alpha) here reproduces the old look
// exactly. A "correct" straight-over would visibly brighten every glow.
const BLIT_FRAG = `
  precision mediump float;
  uniform sampler2D u_texture;
  varying vec2 v_uv;
  void main() {
    vec4 t = texture2D(u_texture, v_uv);
    gl_FragColor = vec4(t.rgb * t.a, t.a);
  }
`

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!
  gl.shaderSource(shader, source.trim())
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('[sky] shader compile failed:', gl.getShaderInfoLog(shader))
  }
  return shader
}

function link(gl: WebGLRenderingContext, vertex: string, fragment: string) {
  const shaders = [compile(gl, gl.VERTEX_SHADER, vertex), compile(gl, gl.FRAGMENT_SHADER, fragment)]
  const program = gl.createProgram()!
  for (const shader of shaders) gl.attachShader(program, shader)
  gl.linkProgram(program)
  return { program, shaders }
}

// Owns the single sky canvas: one WebGL context, every layer rendered into
// its own texture at its own resolution/fps, then composited back-to-front.
// One context and one full-screen canvas instead of four, for the low-end
// wall frame. Call from the component that renders the <canvas>; layers
// below it register with useSkyLayer().
export function useSkyRenderer(canvas: Ref<HTMLCanvasElement | null>) {
  const layers = shallowRef<RegisteredLayer[]>([])
  let gl: WebGLRenderingContext | null = null
  let build: ((layer: RegisteredLayer) => void) | null = null
  let destroy: ((layer: RegisteredLayer) => void) | null = null

  provide(SKY_RENDERER, {
    register(options) {
      const layer: RegisteredLayer = { options, built: null }
      layers.value = [...layers.value, layer].sort((a, b) => a.options.order - b.options.order)
      build?.(layer)
      return () => {
        destroy?.(layer)
        layers.value = layers.value.filter(l => l !== layer)
      }
    },
  })

  let teardown: (() => void) | null = null

  onMounted(() => {
    const el = canvas.value!
    const context = el.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
    if (!context) return
    gl = context

    let needsComposite = true
    let rafId: number | null = null

    const quadBuffer = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW)

    function bindQuad(location: number) {
      gl!.bindBuffer(gl!.ARRAY_BUFFER, quadBuffer)
      gl!.enableVertexAttribArray(location)
      gl!.vertexAttribPointer(location, 2, gl!.FLOAT, false, 0, 0)
    }

    const blit = link(gl, BLIT_VERT, BLIT_FRAG)
    const blitPos = gl.getAttribLocation(blit.program, 'a_pos')

    gl.clearColor(0, 0, 0, 0)
    gl.enable(gl.BLEND)

    function sizeLayer(built: BuiltLayer, resolution: number) {
      built.width = Math.max(1, Math.round(window.innerWidth * resolution))
      built.height = Math.max(1, Math.round(window.innerHeight * resolution))
      gl!.bindTexture(gl!.TEXTURE_2D, built.texture)
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, built.width, built.height, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null)
      gl!.useProgram(built.program)
      gl!.uniform2f(built.uResolution, built.width, built.height)
      gl!.uniform1f(built.uPixelRatio, resolution)
      built.lastDrawTs = null
    }

    build = (layer) => {
      const g = gl!
      const { program, shaders } = link(g, layer.options.vertex, layer.options.fragment)
      g.useProgram(program)
      const aPos = g.getAttribLocation(program, 'a_pos')

      const texture = g.createTexture()!
      g.bindTexture(g.TEXTURE_2D, texture)
      // Linear + clamp: smooth upscaling, and valid for non-power-of-two sizes
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)

      const framebuffer = g.createFramebuffer()!

      const { draw, dispose } = layer.options.setup({
        gl: g,
        program,
        uniform: name => g.getUniformLocation(program, name),
        drawQuad: () => {
          bindQuad(aPos)
          g.drawArrays(g.TRIANGLES, 0, 6)
        },
      })

      const built: BuiltLayer = {
        program, shaders, texture, framebuffer, aPos, draw, dispose,
        uResolution: g.getUniformLocation(program, 'u_resolution'),
        uPixelRatio: g.getUniformLocation(program, 'u_pixel_ratio'),
        width: 0, height: 0, bornTs: null, lastDrawTs: null,
      }
      sizeLayer(built, layer.options.resolution)
      g.bindFramebuffer(g.FRAMEBUFFER, framebuffer)
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, texture, 0)
      g.bindFramebuffer(g.FRAMEBUFFER, null)

      layer.built = built
      needsComposite = true
    }

    destroy = (layer) => {
      const built = layer.built
      if (!built || !gl) return
      built.dispose?.()
      gl.deleteFramebuffer(built.framebuffer)
      gl.deleteTexture(built.texture)
      gl.deleteProgram(built.program)
      for (const shader of built.shaders) gl.deleteShader(shader)
      layer.built = null
      needsComposite = true
    }

    function resize() {
      el.width = window.innerWidth
      el.height = window.innerHeight
      for (const layer of layers.value) {
        if (layer.built) sizeLayer(layer.built, layer.options.resolution)
      }
      needsComposite = true
    }

    function renderLayer(built: BuiltLayer, ts: number) {
      const g = gl!
      built.bornTs ??= ts
      const delta = built.lastDrawTs === null ? 0 : Math.min((ts - built.lastDrawTs) / 1000, 0.5)
      built.lastDrawTs = ts

      g.bindFramebuffer(g.FRAMEBUFFER, built.framebuffer)
      g.viewport(0, 0, built.width, built.height)
      g.useProgram(built.program)
      g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA)
      g.clear(g.COLOR_BUFFER_BIT)
      built.draw((ts - built.bornTs) / 1000, delta)
    }

    function composite(visible: BuiltLayer[]) {
      const g = gl!
      g.bindFramebuffer(g.FRAMEBUFFER, null)
      g.viewport(0, 0, el.width, el.height)
      g.clear(g.COLOR_BUFFER_BIT)
      g.useProgram(blit.program)
      g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA)
      bindQuad(blitPos)
      for (const built of visible) {
        g.bindTexture(g.TEXTURE_2D, built.texture)
        g.drawArrays(g.TRIANGLES, 0, 6)
      }
    }

    function frame(ts: number) {
      rafId = requestAnimationFrame(frame)
      const visible: BuiltLayer[] = []

      for (const layer of layers.value) {
        const built = layer.built
        if (!built || !toValue(layer.options.visible)) continue
        visible.push(built)
        if (built.lastDrawTs === null || ts - built.lastDrawTs >= 1000 / layer.options.fps) {
          renderLayer(built, ts)
          needsComposite = true
        }
      }

      if (needsComposite) {
        composite(visible)
        needsComposite = false
      }
    }

    for (const layer of layers.value) build(layer)
    resize()
    window.addEventListener('resize', resize)

    // Run the loop only while something is visible; a final composite on the
    // way out clears whatever was last shown
    const anyVisible = computed(() => layers.value.some(l => toValue(l.options.visible)))
    const stopWatch = watch([anyVisible, layers], ([visible]) => {
      needsComposite = true
      if (visible && rafId === null) {
        rafId = requestAnimationFrame(frame)
      } else if (!visible && rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
        composite([])
      }
    }, { immediate: true })

    teardown = () => {
      stopWatch()
      if (rafId !== null) cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      for (const layer of layers.value) destroy!(layer)
      gl!.deleteBuffer(quadBuffer)
      gl!.deleteProgram(blit.program)
      for (const shader of blit.shaders) gl!.deleteShader(shader)
      // Free the context now rather than waiting for GC
      gl!.getExtension('WEBGL_lose_context')?.loseContext()
      gl = null
      build = null
      destroy = null
    }
  })

  onBeforeUnmount(() => teardown?.())
}

// Registers a layer with the nearest useSkyRenderer(). Client-only: on the
// server there's no GL, and SSR'd markup for the layer is empty anyway.
export function useSkyLayer(options: SkyLayerOptions) {
  if (import.meta.server) return
  const renderer = inject(SKY_RENDERER)
  if (!renderer) throw new Error('useSkyLayer() must be used inside a component that calls useSkyRenderer()')
  const unregister = renderer.register(options)
  onBeforeUnmount(unregister)
}
