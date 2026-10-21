import type { MaybeRefOrGetter, Ref } from 'vue'

export interface ShaderContext {
  gl: WebGLRenderingContext
  program: WebGLProgram
  uniform: (name: string) => WebGLUniformLocation | null
  // Binds a_pos to a full-screen quad and draws it (for fragment-only layers)
  drawQuad: () => void
}

// time: seconds since mount. delta: seconds since the previous drawn frame
export type ShaderDraw = (time: number, delta: number) => void

export interface ShaderCanvasOptions {
  vertex: string
  fragment: string
  // Canvas pixels per CSS pixel. Below 1 renders a smaller buffer that CSS
  // stretches to full screen — soft layers look the same at a fraction of the
  // fill cost. Device pixel ratio is deliberately ignored.
  resolution: number
  // Frame cap. Slow-moving layers don't need 60fps
  fps: number
  // While false the loop is fully stopped and the canvas cleared
  visible: MaybeRefOrGetter<boolean>
  // Runs once after linking; returns the per-frame draw and optional cleanup
  setup: (context: ShaderContext) => { draw: ShaderDraw, dispose?: () => void }
}

const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1])

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!
  gl.shaderSource(shader, source.trim())
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('[useShaderCanvas] compile failed:', gl.getShaderInfoLog(shader))
  }
  return shader
}

// Shared lifecycle for the sky's WebGL layers, tuned for the low-end wall
// frame: low-res buffer, capped frame rate, and no work at all while hidden.
// Sets u_resolution (vec2, buffer size) and u_pixel_ratio (float) if the
// shader declares them.
export function useShaderCanvas(canvas: Ref<HTMLCanvasElement | null>, options: ShaderCanvasOptions) {
  let teardown: (() => void) | null = null

  onMounted(() => {
    const el = canvas.value!
    const gl = el.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false })
    if (!gl) return

    const vert = compile(gl, gl.VERTEX_SHADER, options.vertex)
    const frag = compile(gl, gl.FRAGMENT_SHADER, options.fragment)
    const program = gl.createProgram()!
    gl.attachShader(program, vert)
    gl.attachShader(program, frag)
    gl.linkProgram(program)
    gl.useProgram(program)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    gl.clearColor(0, 0, 0, 0)

    let quadBuffer: WebGLBuffer | null = null
    const aPos = gl.getAttribLocation(program, 'a_pos')

    const layer = options.setup({
      gl,
      program,
      uniform: name => gl.getUniformLocation(program, name),
      drawQuad: () => {
        if (!quadBuffer) {
          quadBuffer = gl.createBuffer()!
          gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
          gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW)
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
        gl.enableVertexAttribArray(aPos)
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)
        gl.drawArrays(gl.TRIANGLES, 0, 6)
      },
    })

    const uResolution = gl.getUniformLocation(program, 'u_resolution')
    const uPixelRatio = gl.getUniformLocation(program, 'u_pixel_ratio')

    function resize() {
      el.width = Math.max(1, Math.round(window.innerWidth * options.resolution))
      el.height = Math.max(1, Math.round(window.innerHeight * options.resolution))
      gl!.viewport(0, 0, el.width, el.height)
      gl!.uniform2f(uResolution, el.width, el.height)
      gl!.uniform1f(uPixelRatio, options.resolution)
    }

    resize()
    window.addEventListener('resize', resize)

    const frameInterval = 1000 / options.fps
    let rafId: number | null = null
    let startTs: number | null = null
    let lastDrawTs: number | null = null

    function frame(ts: number) {
      rafId = requestAnimationFrame(frame)
      startTs ??= ts
      if (lastDrawTs !== null && ts - lastDrawTs < frameInterval) return

      // Cap delta so a stall (backgrounded tab, resumed loop) doesn't lurch
      const delta = lastDrawTs === null ? 0 : Math.min((ts - lastDrawTs) / 1000, 0.5)
      lastDrawTs = ts
      gl!.clear(gl!.COLOR_BUFFER_BIT)
      layer.draw((ts - startTs) / 1000, delta)
    }

    function start() {
      if (rafId !== null) return
      lastDrawTs = null
      rafId = requestAnimationFrame(frame)
    }

    function stop() {
      if (rafId !== null) cancelAnimationFrame(rafId)
      rafId = null
      gl!.clear(gl!.COLOR_BUFFER_BIT)
    }

    const stopWatch = watch(() => toValue(options.visible), visible => (visible ? start() : stop()), { immediate: true })

    teardown = () => {
      stopWatch()
      stop()
      window.removeEventListener('resize', resize)
      layer.dispose?.()
      if (quadBuffer) gl.deleteBuffer(quadBuffer)
      gl.deleteProgram(program)
      gl.deleteShader(vert)
      gl.deleteShader(frag)
      // Free the context now rather than waiting for GC — the frame's GPU
      // has a small context limit
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  })

  onBeforeUnmount(() => teardown?.())
}
