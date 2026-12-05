// The household's background photo, shown by any theme whose backdrop is
// 'photo' (shared/types/theme.ts). One setting for every such theme.
// Server: server/utils/backdrop*.ts. Docs: docs/backdrop.md.

//   upload    one image uploaded in Settings
//   unsplash  one Unsplash photo picked in Settings
//   topic     Unsplash photos matching a search, rotated on a timer
export const BACKDROP_SOURCES = ['upload', 'unsplash', 'topic'] as const
export type BackdropSource = typeof BACKDROP_SOURCES[number]

// Minutes between photos in 'topic' mode
export const BACKDROP_INTERVALS = [15, 60, 360, 1440] as const
export type BackdropInterval = typeof BACKDROP_INTERVALS[number]

// One Unsplash photo, as Settings lists it and the config stores it
export interface UnsplashPhoto {
  id: string
  // images.unsplash.com URL that takes w / q / fm parameters
  raw: string
  thumb: string
  alt: string | null
  // Average colour, shown while the image loads
  color: string | null
  author: string
  authorUrl: string
  url: string
  // Unsplash asks for a call here each time a photo is shown (server only;
  // always an api.unsplash.com URL, checked before the key is sent)
  downloadLocation: string
}

// What the dashboard shows. `sizable` URLs take Unsplash's w / q params, so
// each screen asks for its own width.
export interface BackdropPhoto {
  src: string
  sizable: boolean
  color: string | null
  alt: string | null
  // Unsplash requires crediting the photographer
  credit: { author: string, authorUrl: string, url: string } | null
}

// GET /api/backdrop/config. The Unsplash key never comes back.
export interface BackdropConfigView {
  source: BackdropSource | null
  hasUpload: boolean
  photo: UnsplashPhoto | null
  topic: string | null
  intervalMinutes: BackdropInterval
  // NUXT_EMAIL_KEY is set, so a key can be saved
  canSaveKey: boolean
  hasUnsplashKey: boolean
  keyUnreadable: boolean
  // Last Unsplash failure (topic mode), for Settings
  error: string | null
}

// PUT /api/backdrop/config. Fields left out keep their saved value.
export interface BackdropConfigInput {
  source?: BackdropSource
  // Looked up again on the server, so the page can't plant URLs
  photoId?: string
  topic?: string
  intervalMinutes?: BackdropInterval
  unsplashKey?: string
}
