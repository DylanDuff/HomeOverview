import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { addTemplate, defineNuxtModule, resolveModule, updateTemplates } from 'nuxt/kit'
import { SOLAR_ICONS } from '../app/utils/solarIcons'
import { THEME_ICON_SETS, type ThemeIconSet } from '../app/utils/themeIcons'
import { THEMES } from '../shared/types/theme'

const TEMPLATE = 'solar-icons.css'
const STYLES = ['linear', 'bold'] as const

// A theme's own drawings: app/assets/icons/<theme>/<icon>.svg, used for
// both styles unless <icon>-bold.svg is there for the on state. The ones in
// <theme>/weather/ only show where the weather does (AppIcon's `weather`)
const DRAWINGS = fileURLToPath(new URL('../app/assets/icons/', import.meta.url))

type IconSelector = (name: string, style: typeof STYLES[number]) => string

// Same escaping @nuxt/icon used (escapeCssSelector)
const iconSelector: IconSelector = (name, style) => `.${`i-solar:${name}-${style}`.replace(/([^\w-])/g, '\\$1')}`

const dataUrl = (svg: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/>\s+</g, '><').trim()).replace(/'/g, '%27')}")`

// One SVG in place of a Solar icon while the theme is on. The Solar rules
// mask the text colour with --svg, which also suits an SVG in currentColor;
// one with its own colours is painted as it is.
function themeRule(theme: string, name: string, styles: readonly typeof STYLES[number][], svg: string, scope = ''): string {
  const paint = svg.includes('currentColor')
    ? ''
    : ';background:var(--svg) 0 0/100% 100% no-repeat;-webkit-mask-image:none;mask-image:none'
  return `:root[data-theme="${theme}"] ${scope}:is(${styles.map(style => iconSelector(name, style)).join(',')}){--svg:${dataUrl(svg)}${paint}}`
}

function drawingRules(theme: string, folder = '', scope = ''): string[] {
  const path = `${DRAWINGS}${theme}/${folder}`
  if (!existsSync(path)) return []
  // Shortest first, so an icon's -bold drawing overrides its shared one
  const files = readdirSync(path).filter(file => file.endsWith('.svg')).sort((a, b) => a.length - b.length)
  return files.map((file) => {
    const [, name = '', bold] = file.match(/^(.+?)(-bold)?\.svg$/) ?? []
    if (!(SOLAR_ICONS as readonly string[]).includes(name)) {
      throw new Error(`[solar-icon-css] app/assets/icons/${theme}/${folder}${file} doesn't match a name in SOLAR_ICONS`)
    }
    return themeRule(theme, name, bold ? ['bold'] : STYLES, readFileSync(`${path}${file}`, 'utf8'), scope)
  })
}

type IconData = { body: string, width?: number, height?: number }

// A theme's whole collection (THEME_ICON_SETS). Every Solar icon needs a
// stand-in, so a new one can't show up in the wrong style unnoticed
function collectionRules(theme: string, set: ThemeIconSet, find: (collection: string, name: string) => IconData | null): string[] {
  return SOLAR_ICONS.flatMap((name) => {
    const icon = set.icons[name]
    if (!icon) {
      if (existsSync(`${DRAWINGS}${theme}/${name}.svg`)) return []
      throw new Error(`[solar-icon-css] THEME_ICON_SETS.${theme} has nothing for ${name}`)
    }
    const { rest, on } = typeof icon === 'string'
      ? { rest: `${icon}${set.styles?.rest ?? ''}`, on: `${icon}${set.styles?.on ?? ''}` }
      : icon
    const svg = (id: string) => {
      const data = find(set.collection, id)
      if (!data) throw new Error(`[solar-icon-css] ${id} is not in ${set.collection} (THEME_ICON_SETS.${theme})`)
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${data.width ?? 16} ${data.height ?? 16}">${data.body}</svg>`
    }
    return rest === on
      ? [themeRule(theme, name, STYLES, svg(rest))]
      : [themeRule(theme, name, ['linear'], svg(rest)), themeRule(theme, name, ['bold'], svg(on))]
  })
}

function themeIconCss(find: Parameters<typeof collectionRules>[2]): string[] {
  const folders = existsSync(DRAWINGS) ? readdirSync(DRAWINGS) : []
  const unknown = folders.find(folder => !(THEMES as readonly string[]).includes(folder))
  if (unknown) throw new Error(`[solar-icon-css] app/assets/icons/${unknown} is not a theme`)

  // Drawings after the collection, so they win over it
  return THEMES.flatMap((theme) => {
    const set = THEME_ICON_SETS[theme]
    return [
      ...set ? collectionRules(theme, set, find) : [],
      ...drawingRules(theme),
      ...drawingRules(theme, 'weather/', '.weather-icon'),
    ]
  })
}

// Writes the CSS for every icon AppIcon can draw (SOLAR_ICONS, -linear and
// -bold) into one stylesheet that ships with the page. AppIcon renders a
// <span class="iconify i-solar:<name>-<style>"> and this CSS draws it (a
// mask of the icon's SVG), so no icon is fetched, styled or resolved at
// runtime. Fails the build on a name the Solar set doesn't have. After them
// come the themes' own icons (themeIconCss, docs/themes.md#theme-icons).
//
// This replaced @nuxt/icon (Dec 2026), whose CSS mode fetched each icon
// the first time it rendered, inserted a <style> per icon (restyling the
// page), and ran per-icon setup code. The rules come from the same
// getIconCSS call and options it used (:where() selector, compressed), so
// icons look the same. @iconify/utils is resolved through the @nuxt/icon
// package, which stays installed for it. Docs: docs/performance.md.
export default defineNuxtModule({
  meta: { name: 'solar-icon-css' },
  setup(_options, nuxt) {
    const here = { url: new URL(import.meta.url) }
    const iconEntry = resolveModule('@nuxt/icon', here)
    const from = { url: new URL(`file://${iconEntry}`) }

    addTemplate({
      filename: TEMPLATE,
      write: true,
      async getContents() {
        const { getIconCSS } = await import(resolveModule('@iconify/utils/lib/css/icon', from))
        const { getIconData } = await import(resolveModule('@iconify/utils/lib/icon-set/get-icon', from))
        const collections = new Map<string, unknown>()
        const find = (collection: string, name: string) => {
          if (!collections.has(collection)) {
            collections.set(collection, JSON.parse(readFileSync(resolveModule(`@iconify-json/${collection}/icons.json`, here), 'utf8')))
          }
          return getIconData(collections.get(collection), name)
        }
        const solar = SOLAR_ICONS.flatMap(name => STYLES.map((style) => {
          const data = find('solar', `${name}-${style}`)
          if (!data) throw new Error(`[solar-icon-css] ${name}-${style} is not in the Solar set`)
          return getIconCSS(data, { iconSelector: `:where(${iconSelector(name, style)})`, format: 'compressed' })
        }))
        return [...solar, ...themeIconCss(find)].join('\n')
      },
    })
    // In dev, redraw when a theme's icons change
    nuxt.hook('builder:watch', async (_event, path) => {
      if (/assets\/icons\/|themeIcons/.test(path)) await updateTemplates({ filter: template => template.filename === TEMPLATE })
    })
    // First, where @nuxt/icon's <style> tags used to go (top of <head>)
    nuxt.options.css.unshift(`#build/${TEMPLATE}`)
  },
})
