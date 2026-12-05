import type { BackdropPhoto } from '#shared/types/backdrop'

// The background photo screens show under a 'photo' theme (null for none).
// Live changes arrive as { kind: 'backdrop' } updates.
export default defineEventHandler((): BackdropPhoto | null => currentBackdrop())
