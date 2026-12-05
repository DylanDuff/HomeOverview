// Performance mode: whether this screen draws costly CSS effects (backdrop
// blur) or takes the lightweight path, flagged by data-lite on <html>.
// off:  every effect, even on the wall frame
// auto: lightweight on the wall frame only (the default)
// fast: lightweight everywhere
// Per device, in stores/settings.ts. See docs/kiosk.md.

export const EFFECTS_MODES = ['off', 'auto', 'fast'] as const
export type EffectsMode = (typeof EFFECTS_MODES)[number]

// Per-device settings in localStorage. Shared with the head script in
// nuxt.config, which reads the mode before first paint.
export const SETTINGS_STORAGE_KEY = 'home-overview:settings'

// Anything that isn't off or fast (missing, corrupt) counts as auto. Also
// inlined into that head script as source, so keep it self-contained.
export function liteEffects(mode: unknown, onFrame: boolean): boolean {
  return mode === 'fast' || (mode !== 'off' && onFrame)
}

