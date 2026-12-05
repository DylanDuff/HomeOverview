import type { BackdropPhoto, UnsplashPhoto } from '#shared/types/backdrop'
import { themeBackdrop } from '#shared/types/theme'

// The background photo every screen shows while a 'photo' theme is on
// (shared/types/theme.ts). Works out the current photo from the saved
// settings (backdropConfig.ts) and, in topic mode, rotates through random
// Unsplash photos on a timer. Changes go out as a { kind: 'backdrop' }
// HomeUpdate. Topic mode only calls Unsplash while a photo theme is on.

let current: BackdropPhoto | null = null
let lastError: string | null = null
let queue: UnsplashPhoto[] = []
let timer: ReturnType<typeof setTimeout> | null = null
// Bumped by every restart, so a slow fetch from before can't win
let generation = 0

export function currentBackdrop(): BackdropPhoto | null {
  return current
}

export function backdropError(): string | null {
  return lastError
}

function fromUnsplash(photo: UnsplashPhoto): BackdropPhoto {
  return {
    src: photo.raw,
    sizable: true,
    color: photo.color,
    alt: photo.alt,
    credit: { author: photo.author, authorUrl: photo.authorUrl, url: photo.url },
  }
}

function show(photo: BackdropPhoto | null): void {
  if (JSON.stringify(photo) === JSON.stringify(current)) return
  current = photo
  publishHomeUpdate({ kind: 'backdrop', photo })
}

export function stopBackdrop(): void {
  if (timer) clearTimeout(timer)
  timer = null
}

// Next photo from the queue, fetching a fresh batch when it runs out. On a
// failure the current photo stays up and the next tick tries again.
async function rotate(key: string, topic: string, intervalMs: number, run: number): Promise<void> {
  try {
    if (!queue.length) queue = await randomUnsplash(key, topic)
    if (run !== generation) return
    const next = queue.shift()
    if (next) {
      trackUnsplashView(key, next)
      show(fromUnsplash(next))
    }
    lastError = null
  }
  catch (failure) {
    if (run !== generation) return
    lastError = (failure as Error).message
  }
  timer = setTimeout(() => rotate(key, topic, intervalMs, run), intervalMs)
}

// Re-reads the settings and theme. Called on boot, after every settings
// save and whenever the theme changes.
export async function restartBackdrop(): Promise<void> {
  stopBackdrop()
  const run = ++generation
  queue = []
  lastError = null
  const [config, theme] = await Promise.all([getBackdropConfig(), getTheme()])
  if (run !== generation) return

  if (config.source === 'upload' && config.upload) {
    show({ src: `/api/backdrop/upload?v=${config.upload.version}`, sizable: false, color: null, alt: null, credit: null })
    return
  }
  const key = readUnsplashKey(config)
  if (config.source === 'unsplash' && config.photo) {
    if (key && themeBackdrop(theme) === 'photo') trackUnsplashView(key, config.photo)
    show(fromUnsplash(config.photo))
    return
  }
  if (config.source === 'topic' && config.topic && key) {
    // Not shown anywhere: no calls. The next photo theme restarts this.
    if (themeBackdrop(theme) !== 'photo') return
    await rotate(key, config.topic, config.intervalMinutes * 60_000, run)
    return
  }
  show(null)
}
