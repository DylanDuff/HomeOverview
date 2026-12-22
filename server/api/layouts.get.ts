import type { LayoutConfig } from '#shared/utils/layouts'

// The layout schedule and the coming days off (server/utils/layoutConfig.ts)
export default defineEventHandler((event): Promise<LayoutConfig> => getLayoutConfig(event.path))
