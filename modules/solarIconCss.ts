import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { addTemplate, defineNuxtModule, resolveModule, updateTemplates } from 'nuxt/kit'
import { SOLAR_ICONS } from '../app/utils/solarIcons'
import { THEME_ICON_SETS, type ThemeIconSet } from '../app/utils/themeIcons'
import { THEMES } from '../shared/types/theme'

const STYLES = ['linear', 'bold'] as const
const SOLAR = 'solar'
const URL_TEMPLATE = 'theme-icon-sheets.ts'
const URL_BASE = '/theme-icons'
const YEAR_SECONDS = 365 * 24 * 60 * 60

// Each icon rule only sets --svg; this draws it, as a mask in the text
// colour. Until a theme's sheet has loaded there's no --svg, and the
// fallback leaves the icon's space empty.
const mask = '0 0/100% 100% no-repeat'
const BASE_CSS = `:where(.iconify){display:inline-block;width:1em;height:1em;background-color:currentColor;-webkit-mask:var(--svg,linear-gradient(transparent,transparent)) ${mask};mask:var(--svg,linear-gradient(transparent,transparent)) ${mask}}`

// A theme's own drawings: app/assets/icons/<theme>/<icon>.svg, used for
// both styles unless <icon>-bold.svg is there for the on state. The ones in
// <theme>/weather/ only show where the weather does (AppIcon's `weather`)
const DRAWINGS = fileURLToPath(new URL('../app/assets/icons/', import.meta.url))

type IconSelector = (name: string, style: typeof STYLES[number]) => string

// Same escaping @nuxt/icon used (escapeCssSelector)
const iconSelector: IconSelector = (name, style) => `.${`i-solar:${name}-${style}`.replace(/([^\w-])/g, '\\$1')}`

const dataUrl = (svg: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/>\s+</g, '><').trim()).replace(/'/g, '%27')}")`

// One SVG in place of a Solar icon while the theme is on. An SVG in
// currentColor is a mask like the rest; one with its own colours is painted
// as it is.
function themeRule(theme: string, name: string, styles: readonly typeof STYLES[number][], svg: string, scope = ''): string {
  const paint = svg.includes('currentColor')
    ? ''
    : `;background:var(--svg) ${mask};-webkit-mask-image:none;mask-image:none`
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

type FindIcon = (collection: string, name: string) => { body: string, width?: number, height?: number } | null

function collectionSvg(find: FindIcon, collection: string, name: string): string {
  const data = find(collection, name)
  if (!data) throw new Error(`[solar-icon-css] ${name} is not in @iconify-json/${collection}`)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${data.width ?? 16} ${data.height ?? 16}">${data.body}</svg>`
}

const solarRules = (find: FindIcon) => SOLAR_ICONS.flatMap(name => STYLES.map(style =>
  `:where(${iconSelector(name, style)}){--svg:${dataUrl(collectionSvg(find, SOLAR, `${name}-${style}`))}}`))

// Solar's outlines are 1.5 wide on a 24 grid: thicker thread, and gaps the
// round ends leave visible
const stitch = (svg: string) => svg.replaceAll('stroke-width="1.5"', 'stroke-width="1.9" stroke-dasharray="2.2 2.9"')

// A theme's whole collection (THEME_ICON_SETS). Every Solar icon needs a
// stand-in, so a new one can't show up in the wrong style unnoticed
function collectionRules(theme: string, set: ThemeIconSet, find: FindIcon): string[] {
  return SOLAR_ICONS.flatMap((name) => {
    const icon = set.icons ? set.icons[name] : name
    if (!icon) {
      if (existsSync(`${DRAWINGS}${theme}/${name}.svg`)) return []
      throw new Error(`[solar-icon-css] THEME_ICON_SETS.${theme} has nothing for ${name}`)
    }
    const svg = (style = '') => collectionSvg(find, set.collection, `${icon}${style}`)
    if (!set.styles || set.plain?.includes(name)) {
      return [themeRule(theme, name, STYLES, svg(set.styles?.plain ?? set.styles?.rest))]
    }
    const rest = svg(set.styles.rest)
    const on = svg(set.styles.on)
    return [themeRule(theme, name, ['linear'], set.stitched ? stitch(rest) : rest), themeRule(theme, name, ['bold'], on)]
  })
}

// Stylesheet name -> its rules: Solar, and one per theme with icons of its
// own, drawings after the collection so they win over it
function iconSheets(find: FindIcon): Map<string, string[]> {
  const sheets = new Map([[SOLAR, solarRules(find)]])
  for (const theme of THEMES) {
    const set = THEME_ICON_SETS[theme]
    const rules = [
      ...set ? collectionRules(theme, set, find) : [],
      ...drawingRules(theme),
      ...drawingRules(theme, 'weather/', '.weather-icon'),
    ]
    if (rules.length) sheets.set(theme, rules)
  }
  return sheets
}

// The sheets a theme needs: its own, and Solar's unless a collection covers
// every icon
const hasDrawings = (theme: string) => existsSync(`${DRAWINGS}${theme}`)
const sheetsFor = (theme: typeof THEMES[number]) => [
  ...THEME_ICON_SETS[theme] ? [] : [SOLAR],
  ...THEME_ICON_SETS[theme] || hasDrawings(theme) ? [theme] : [],
]

// Writes the CSS for every icon AppIcon can draw (SOLAR_ICONS, -linear and
// -bold): AppIcon renders <span class="iconify i-solar:<name>-<style>"> and
// this CSS draws it, so no icon is fetched, styled or resolved at runtime.
// Fails the build on a name the Solar set doesn't have.
//
// Solar's rules and each theme's own (docs/themes.md#theme-icons) are
// separate stylesheets. #build/theme-icon-sheets has their URLs per theme,
// and app.vue links only the current theme's, in the server's HTML, so the
// first paint has them. They're public files with a hash in the name rather
// than Vite assets, which Nuxt would preload on every page, all of them.
//
// This replaced @nuxt/icon (Dec 2026), whose CSS mode fetched each icon
// the first time it rendered, inserted a <style> per icon (restyling the
// page), and ran per-icon setup code. @iconify/utils is resolved through
// the @nuxt/icon package, which stays installed for it. Docs:
// docs/performance.md.
export default defineNuxtModule({
  meta: { name: 'solar-icon-css' },
  setup(_options, nuxt) {
    const here = { url: new URL(import.meta.url) }
    const iconEntry = resolveModule('@nuxt/icon', here)
    const from = { url: new URL(`file://${iconEntry}`) }

    const unknown = (existsSync(DRAWINGS) ? readdirSync(DRAWINGS) : []).find(folder => !(THEMES as readonly string[]).includes(folder))
    if (unknown) throw new Error(`[solar-icon-css] app/assets/icons/${unknown} is not a theme`)

    async function readSheets() {
      const { getIconData } = await import(resolveModule('@iconify/utils/lib/icon-set/get-icon', from))
      const collections = new Map<string, unknown>()
      return iconSheets((collection, name) => {
        if (!collections.has(collection)) {
          collections.set(collection, JSON.parse(readFileSync(resolveModule(`@iconify-json/${collection}/icons.json`, here), 'utf8')))
        }
        return getIconData(collections.get(collection), name)
      })
    }
    // Written once the build directory has been cleared, before the server
    // copies its public files
    const folder = join(nuxt.options.buildDir, 'theme-icons')
    const urls = new Map<string, string>()
    async function writeSheets() {
      mkdirSync(folder, { recursive: true })
      for (const [name, rules] of await readSheets()) {
        const css = rules.join('\n')
        const file = `${name}.${createHash('sha256').update(css).digest('hex').slice(0, 8)}.css`
        writeFileSync(join(folder, file), css)
        urls.set(name, `${URL_BASE}/${file}`)
      }
    }

    addTemplate({
      filename: URL_TEMPLATE,
      write: true,
      async getContents() {
        await writeSheets()
        const sheets = Object.fromEntries(THEMES.map(theme => [theme, sheetsFor(theme).map(name => urls.get(name))]))
        return `export const THEME_ICON_SHEETS: Record<string, string[]> = ${JSON.stringify(sheets, null, 2)}\n`
      },
    })
    nuxt.options.nitro.publicAssets ||= []
    nuxt.options.nitro.publicAssets.push({ dir: folder, baseURL: URL_BASE, maxAge: YEAR_SECONDS })

    addTemplate({ filename: 'icon-base.css', write: true, getContents: () => BASE_CSS })
    // First, where @nuxt/icon's <style> tags used to go (top of <head>)
    nuxt.options.css.unshift('#build/icon-base.css')

    // In dev, redraw when a theme's icons change
    nuxt.hook('builder:watch', async (_event, path) => {
      if (/assets\/icons\/|themeIcons/.test(path)) await updateTemplates({ filter: template => template.filename === URL_TEMPLATE })
    })
  },
})
