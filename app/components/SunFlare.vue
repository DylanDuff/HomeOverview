<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    hour?: number;
    opacity?: number;
    size?: number;
    glow?: number;
    rays?: number;
    halo?: number;
    flare?: number;
  }>(),
  { hour: 12, opacity: 1.0, size: 0.6, glow: 0.85, rays: 0.03, halo: 0.26, flare: 0.0 },
);

const canvas = ref<HTMLCanvasElement | null>(null);

const VERT = `
  attribute vec2 a_pos;
  void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

// Layers (all in aspect-corrected UV space):
//   Sun disk        — hard-edged sphere, warm white
//   Concentric glow — 4 exponential falloff rings, warm → cool
//   Starburst       — 12-ray power-of-sin, very slowly rotating
//   Rainbow halo    — 22° ring with hue-mapped spectral colors
//   Lens flare      — 4 artifacts along the sun↔screen-center axis,
//                     blue-shifted like a real camera lens
//
// Sun follows a sky arc: lower-left (6h) → high-center (12h) → lower-right (18h).
// Color temperature varies with elevation: warm orange at low sun, white at zenith.
// Each visual layer is independently scaled by its own uniform multiplier.
const FRAG = `
  precision mediump float;

  uniform float u_time;
  uniform float u_hour;
  uniform float u_opacity;
  uniform float u_size;    // disk + glow radius scale
  uniform float u_glow;    // concentric glow intensity
  uniform float u_rays;    // starburst intensity
  uniform float u_halo;    // rainbow ring intensity
  uniform float u_flare;   // lens flare artifact intensity
  uniform vec2  u_resolution;

  const float PI = 3.14159265;

  // Hue [0,1] → RGB — used for rainbow halo and iridescent flare
  vec3 hue2rgb(float h) {
    h = fract(h);
    return clamp(vec3(
      abs(h * 6.0 - 3.0) - 1.0,
      2.0 - abs(h * 6.0 - 2.0),
      2.0 - abs(h * 6.0 - 4.0)
    ), 0.0, 1.0);
  }

  void main() {
    vec2 uv      = gl_FragCoord.xy / u_resolution;
    float aspect = u_resolution.x / u_resolution.y;
    vec2 aUv     = vec2(uv.x * aspect, uv.y);

    float h = mod(u_hour, 24.0);

    // Visibility window: rises 5:30→8:00, sets 16:00→19:00
    float sunVis = smoothstep(5.5, 8.0, h) * (1.0 - smoothstep(16.0, 19.0, h));
    float totalOpacity = sunVis * u_opacity;
    if (totalOpacity < 0.001) {
      gl_FragColor = vec4(0.0);
      return;
    }

    // Sun arc across the sky
    float sunT  = clamp((h - 6.0) / 12.0, 0.0, 1.0);
    float elev  = sin(PI * sunT);           // 0 at horizon, 1 at zenith
    vec2 sunPos = vec2(
      aspect * mix(0.08, 0.92, sunT),
      0.07 + elev * 0.84
    );

    float sunR  = 0.080 * u_size;
    vec2  toSun = aUv - sunPos;
    float dist  = length(toSun);
    float angle = atan(toSun.y, toSun.x);

    // Per-elevation colour: warm orange-red low, white-yellow high
    vec3 diskCol  = mix(vec3(1.00, 0.72, 0.38), vec3(1.00, 0.97, 0.88), elev);
    vec3 glowTCol = mix(vec3(1.00, 0.65, 0.25), vec3(1.00, 0.93, 0.65), elev);
    vec3 glowWCol = mix(vec3(1.00, 0.75, 0.45), vec3(1.00, 0.90, 0.72), elev);

    vec3  col   = vec3(0.0);
    float alpha = 0.0;

    // ── Sun disk ──────────────────────────────────────────────────
    float disk = smoothstep(sunR, sunR * 0.87, dist);
    col   += diskCol * disk * 2.8;
    alpha  = max(alpha, disk);

    // ── Concentric glow (4 layers) ────────────────────────────────
    float g1 = exp(-dist / (sunR * 1.3))  * 1.40 * u_glow;
    float g2 = exp(-dist / (sunR * 3.8))  * 0.90 * u_glow;
    float g3 = exp(-dist / (sunR * 10.0)) * 0.55 * u_glow;
    float g4 = exp(-dist / (sunR * 32.0)) * 0.42 * u_glow;

    col   += glowTCol * g1 + glowTCol * g2 + glowWCol * g3 + glowWCol * g4;
    alpha  = clamp(alpha + g1*1.0 + g2*0.75 + g3*0.50 + g4*0.28, 0.0, 1.0);

    // ── Starburst (12-ray) ─────────────────────────────────────────
    // Two interleaved 6-ray sets, one slightly shorter, very slow rotation
    float rot = u_time * 0.04;
    float r1  = pow(max(0.0, sin((angle + rot) * 6.0)), 14.0);
    float r2  = pow(max(0.0, sin((angle + rot) * 6.0 + PI / 6.0)), 20.0) * 0.55;
    float burst = (r1 + r2) * exp(-dist / (sunR * 7.0)) * 0.90 * u_rays;
    burst *= 0.88 + 0.12 * sin(u_time * 0.9);
    col   += mix(diskCol, vec3(1.0), 0.5) * burst;
    alpha  = clamp(alpha + burst * 0.60, 0.0, 1.0);

    // ── Corona + ice-crystal halo ─────────────────────────────────
    // Two components:
    //   corona — broad soft glow extending well past the disk, naturally
    //            brightens the sky like atmospheric scattering
    //   ring   — faint spectral ring at 22° (4× disk radius), kept subtle
    //            so it reads as shimmer, not a neon band
    float haloShimmer = 0.90 + 0.10 * sin(u_time * 0.4);

    float corona     = exp(-dist / (sunR * 9.0)) * 0.45 * u_glow;
    vec3  coronaCol  = mix(glowTCol, vec3(1.0, 1.0, 1.0), 0.4);
    col   += coronaCol * corona;
    alpha  = clamp(alpha + corona * 0.55, 0.0, 1.0);

    // Organically warped ring — radius varies with angle using 3 overlapping
    // sine waves so the circle bulges unevenly. Ring width scales with outward
    // displacement so thick where it stretches, thin where it pinches.
    float baseHaloR = sunR * 4.0;
    float baseHaloW = sunR * 0.50;
    // All multipliers on angle must be integers so the function is periodic
    // over [-PI, PI] and does not create a visible seam at the atan2 wrap point.
    float warp = sin(angle * 2.0 + u_time * 0.05)        * 0.50
               + sin(angle * 3.0 - u_time * 0.08 + 1.20) * 0.35
               + sin(angle * 1.0 + u_time * 0.03 + 2.10) * 0.25;
    float warpedR = baseHaloR + warp * sunR * 0.55;
    float warpedW = baseHaloW * (1.0 + max(0.0, warp) * 0.90);
    float haloD   = dist - warpedR;
    float ringMask = exp(-(haloD * haloD) / (warpedW * warpedW * 0.35)) * 0.28 * u_halo;
    ringMask *= haloShimmer;
    // Hue driven by angle so every colour (R/G/B) sits at the mask peak and is
    // equally visible. A small radial shift adds the real-halo red-inside /
    // violet-outside gradient on top of the angular cycle.
    float radialT = clamp((dist - (warpedR - warpedW)) / (warpedW * 2.0), 0.0, 1.0);
    float spectT  = fract((angle + PI) / (2.0 * PI) + radialT * 0.08 + u_time * 0.004);
    vec3  haloCol = hue2rgb(spectT);
    col   += haloCol * ringMask * 1.4;
    alpha  = clamp(alpha + ringMask * 0.50, 0.0, 1.0);

    // ── Lens flare artifacts ───────────────────────────────────────
    // Artifacts run along the sun → screen-centre axis.
    // Real lens flares sit on the opposite side (t > 1) and have cool
    // blue-tinted colours to contrast with the warm sun.
    vec2  ctr  = vec2(aspect * 0.5, 0.5);
    vec2  fVec = ctr - sunPos;

    // Flare 1 — small bright blob at 55% of the way to centre
    vec2  f1c = sunPos + fVec * 0.55;
    float f1  = exp(-length(aUv - f1c) / (sunR * 0.45)) * 0.85 * u_flare;
    col  += vec3(0.85, 0.90, 1.00) * f1;
    alpha = clamp(alpha + f1 * 0.55, 0.0, 1.0);

    // Flare 2 — soft ring just past centre (t=1.15)
    vec2  f2c = sunPos + fVec * 1.15;
    float f2d = length(aUv - f2c);
    float f2r = sunR * 0.80;
    float f2  = (exp(-abs(f2d - f2r * 0.55) / (sunR * 0.22)) * 0.55
              +  exp(-f2d / (sunR * 1.1)) * 0.35) * u_flare;
    col  += vec3(0.80, 0.88, 1.00) * f2;
    alpha = clamp(alpha + f2 * 0.45, 0.0, 1.0);

    // Flare 3 — larger dim ring at t=1.65
    vec2  f3c = sunPos + fVec * 1.65;
    float f3d = length(aUv - f3c);
    float f3r = sunR * 1.55;
    float f3  = exp(-abs(f3d - f3r) / (sunR * 0.28)) * 0.45 * u_flare;
    col  += vec3(0.75, 0.84, 1.00) * f3;
    alpha = clamp(alpha + f3 * 0.35, 0.0, 1.0);

    // Flare 4 — small iridescent spot at t=2.3
    vec2  f4c   = sunPos + fVec * 2.30;
    float f4d   = length(aUv - f4c);
    float f4    = exp(-f4d / (sunR * 0.38)) * 0.55 * u_flare;
    vec3  f4col = mix(hue2rgb(fract(f4d / sunR * 1.8 + 0.55)), vec3(0.8, 0.9, 1.0), 0.5);
    col  += f4col * f4;
    alpha = clamp(alpha + f4 * 0.40, 0.0, 1.0);

    // ── Tone map + output ──────────────────────────────────────────
    // Very light compression only — keeps glow colours vivid
    col   = col / (1.0 + col * 0.18);
    col   = clamp(col, 0.0, 1.0);
    alpha = clamp(alpha, 0.0, 1.0);

    gl_FragColor = vec4(col, alpha * totalOpacity);
  }
`;

let cleanup: (() => void) | null = null;

onMounted(() => {
  const el = canvas.value!;
  const gl = el.getContext("webgl", { alpha: true, premultipliedAlpha: false });
  if (!gl) return;

  function compileShader(type: number, src: string): WebGLShader {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src.trim());
    gl.compileShader(shader);
    return shader;
  }

  const vert = compileShader(gl.VERTEX_SHADER, VERT);
  const frag = compileShader(gl.FRAGMENT_SHADER, FRAG);
  const program = gl.createProgram()!;
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.useProgram(program);

  const aPos = gl.getAttribLocation(program, "a_pos");
  const uTime = gl.getUniformLocation(program, "u_time");
  const uHour = gl.getUniformLocation(program, "u_hour");
  const uOpacity = gl.getUniformLocation(program, "u_opacity");
  const uSize = gl.getUniformLocation(program, "u_size");
  const uGlow = gl.getUniformLocation(program, "u_glow");
  const uRays = gl.getUniformLocation(program, "u_rays");
  const uHalo = gl.getUniformLocation(program, "u_halo");
  const uFlare = gl.getUniformLocation(program, "u_flare");
  const uResolution = gl.getUniformLocation(program, "u_resolution");

  const quadVerts = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
  const quadBuffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    el.width = window.innerWidth * dpr;
    el.height = window.innerHeight * dpr;
    el.style.width = `${window.innerWidth}px`;
    el.style.height = `${window.innerHeight}px`;
    gl.viewport(0, 0, el.width, el.height);
    gl.uniform2f(uResolution, el.width, el.height);
  }

  resize();
  window.addEventListener("resize", resize);

  let rafId: number;

  function draw(ts: number) {
    rafId = requestAnimationFrame(draw);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uTime, ts / 1000);
    gl.uniform1f(uHour, props.hour);
    gl.uniform1f(uOpacity, props.opacity);
    gl.uniform1f(uSize, props.size);
    gl.uniform1f(uGlow, props.glow);
    gl.uniform1f(uRays, props.rays);
    gl.uniform1f(uHalo, props.halo);
    gl.uniform1f(uFlare, props.flare);

    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  rafId = requestAnimationFrame(draw);

  cleanup = () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener("resize", resize);
    gl.deleteBuffer(quadBuffer);
    gl.deleteProgram(program);
    gl.deleteShader(vert);
    gl.deleteShader(frag);
  };
});

onBeforeUnmount(() => cleanup?.());
</script>

<template>
  <canvas ref="canvas" class="sun-flare" />
</template>

<style scoped>
.sun-flare {
  position: fixed;
  inset: 0;
  z-index: -7;
  pointer-events: none;
}
</style>
