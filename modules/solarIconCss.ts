import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { addTemplate, defineNuxtModule, resolveModule, updateTemplates } from 'nuxt/kit'
import { SOLAR_ICONS } from '../app/utils/solarIcons'
import { THEMES } from '../shared/types/theme'

const TEMPLATE = 'solar-icons.css'
const STYLES = ['linear', 'bold'] as const

// A theme's own drawings: app/assets/icons/<theme>/<icon>.svg, used for
// both styles unless <icon>-bold.svg is there for the on state
const DRAWINGS = fileURLToPath(new URL('../app/assets/icons/', import.meta.url))

// Same escaping @nuxt/icon used (escapeCssSelector)
const iconSelector = (cls: string) => `.${cls.replace(/([^\w-])/g, '\\$1')}`

const dataUrl = (svg: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/>\s+</g, '><').trim()).replace(/'/g, '%27')}")`

// The rules that swap in the themes' drawings while each theme is on. The
// Solar rules mask the text colour with --svg, which also suits a drawing
// in currentColor; one with its own colours is painted as it is.
function themeIconCss(): string[] {
  const folders = existsSync(DRAWINGS) ? readdirSync(DRAWINGS) : []
  const unknown = folders.find(folder => !(THEMES as readonly string[]).includes(folder))
  if (unknown) throw new Error(`[solar-icon-css] app/assets/icons/${unknown} is not a theme`)

  return folders.flatMap((theme) => {
    // Shortest first, so an icon's -bold drawing overrides its shared one
    const files = readdirSync(`${DRAWINGS}${theme}`).filter(file => file.endsWith('.svg')).sort((a, b) => a.length - b.length)
    return files.map((file) => {
      const [, name = '', bold] = file.match(/^(.+?)(-bold)?\.svg$/) ?? []
      if (!(SOLAR_ICONS as readonly string[]).includes(name)) {
        throw new Error(`[solar-icon-css] app/assets/icons/${theme}/${file} doesn't match a name in SOLAR_ICONS`)
      }
      const selectors = (bold ? ['bold'] : STYLES).map(style => iconSelector(`i-solar:${name}-${style}`))
      const svg = readFileSync(`${DRAWINGS}${theme}/${file}`, 'utf8')
      const paint = svg.includes('currentColor')
        ? ''
        : ';background:var(--svg) 0 0/100% 100% no-repeat;-webkit-mask-image:none;mask-image:none'
      return `:root[data-theme="${theme}"] :is(${selectors.join(',')}){--svg:${dataUrl(svg)}${paint}}`
    })
  })
}

// Writes the CSS for every icon AppIcon can draw (SOLAR_ICONS, -linear and
// -bold) into one stylesheet that ships with the page. AppIcon renders a
// <span class="iconify i-solar:<name>-<style>"> and this CSS draws it (a
// mask of the icon's SVG), so no icon is fetched, styled or resolved at
// runtime. Fails the build on a name the Solar set doesn't have. After them
// come the themes' own drawings (themeIconCss, docs/themes.md#theme-icons).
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
    const classes = SOLAR_ICONS.flatMap(name => STYLES.map(style => `i-solar:${name}-${style}`))

    addTemplate({
      filename: TEMPLATE,
      write: true,
      async getContents() {
        const { getIconCSS } = await import(resolveModule('@iconify/utils/lib/css/icon', from))
        const { getIconData } = await import(resolveModule('@iconify/utils/lib/icon-set/get-icon', from))
        const set = JSON.parse(readFileSync(resolveModule('@iconify-json/solar/icons.json', here), 'utf8'))
        const solar = classes.map((cls) => {
          const data = getIconData(set, cls.slice('i-solar:'.length))
          if (!data) throw new Error(`[solar-icon-css] ${cls} is not in the Solar set`)
          return getIconCSS(data, { iconSelector: `:where(${iconSelector(cls)})`, format: 'compressed' })
        })
        return [...solar, ...themeIconCss()].join('\n')
      },
    })
    // In dev, redraw when a drawing changes
    nuxt.hook('builder:watch', async (_event, path) => {
      if (path.includes('assets/icons/')) await updateTemplates({ filter: template => template.filename === TEMPLATE })
    })
    // First, where @nuxt/icon's <style> tags used to go (top of <head>)
    nuxt.options.css.unshift(`#build/${TEMPLATE}`)
  },
})
