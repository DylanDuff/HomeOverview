import type { Component } from 'vue'
import { LazyBauhausHeader, LazyBauhausPoster, LazyBauhausShape, LazyChristmasDecor, LazyChristmasEvening, LazyChristmasHeader, LazyChristmasMorning, LazyHudDecor, LazyHudHeader, LazyInkFrontPage, LazyInkHeader, LazyNightDesk, LazyLinenHeader, LazyLinenMorning, LazyNightDial, LazyNightHeader, LazyPaperDesk, LazyPaperHeader, LazyPaperNightClock } from '#components'
import type { LayoutKey } from '#shared/utils/layouts'
import type { ThemeId } from '#shared/types/theme'

// Every part gets the layout that's showing (weekday, weekdayEvening…), so
// it can suit each one. Declare it: defineProps<ThemePartProps>()
export interface ThemePartProps {
  layout: LayoutKey
}

// The dashboard's parts a theme can supply itself. ThemePart renders them;
// whatever a theme leaves out is the default, so only list what the default
// doesn't suit. Docs: docs/themes.md#theme-parts.
export interface ThemeParts {
  // Decoration around every page, Settings included (app.vue). Default: none
  decor?: Component
  // In place of SummaryHeader, in every layout but night
  header?: Component
  // In place of the time in the night layout (LeadNightClock)
  nightClock?: Component
  // In place of the icon in WeatherIcon. Gets `condition` and `pod` instead
  // of a layout, and is sized by font-size
  weatherIcon?: Component
  // The whole main column, header included, for the layouts listed
  main?: Partial<Record<LayoutKey, Component>>
}

export type ThemePartName = keyof ThemeParts

// Lazy, so a theme's parts only load while it's on
export const THEME_PARTS: Partial<Record<ThemeId, ThemeParts>> = {
  christmas: {
    decor: LazyChristmasDecor,
    header: LazyChristmasHeader,
    main: { weekday: LazyChristmasMorning, weekdayEvening: LazyChristmasEvening },
  },
  bauhaus: { header: LazyBauhausHeader, main: { weekday: LazyBauhausPoster }, weatherIcon: LazyBauhausShape },
  ink: { header: LazyInkHeader, main: { weekday: LazyInkFrontPage } },
  linen: { header: LazyLinenHeader, main: { weekday: LazyLinenMorning } },
  night: { header: LazyNightHeader, main: { weekday: LazyNightDesk }, nightClock: LazyNightDial },
  paper: { header: LazyPaperHeader, main: { weekday: LazyPaperDesk }, nightClock: LazyPaperNightClock },
  hud: { decor: LazyHudDecor, header: LazyHudHeader },
}

export function themePart(theme: ThemeId, name: ThemePartName, layout: LayoutKey): Component | undefined {
  const parts = THEME_PARTS[theme]
  return name === 'main' ? parts?.main?.[layout] : parts?.[name]
}
