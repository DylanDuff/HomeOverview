import { readFileSync } from 'node:fs'
import { addTemplate, defineNuxtModule, resolveModule } from 'nuxt/kit'
import { SOLAR_ICONS } from '../app/utils/solarIcons'

// Writes the CSS for every icon AppIcon can draw (SOLAR_ICONS, -linear and
// -bold) into one stylesheet that ships with the page. AppIcon renders a
// <span class="iconify i-solar:<name>-<style>"> and this CSS draws it (a
// mask of the icon's SVG), so no icon is fetched, styled or resolved at
// runtime. Fails the build on a name the Solar set doesn't have.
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
    const classes = SOLAR_ICONS.flatMap(name => [`i-solar:${name}-linear`, `i-solar:${name}-bold`])

    addTemplate({
      filename: 'solar-icons.css',
      write: true,
      async getContents() {
        const { getIconCSS } = await import(resolveModule('@iconify/utils/lib/css/icon', from))
        const { getIconData } = await import(resolveModule('@iconify/utils/lib/icon-set/get-icon', from))
        const set = JSON.parse(readFileSync(resolveModule('@iconify-json/solar/icons.json', here), 'utf8'))
        return classes.map((cls) => {
          const data = getIconData(set, cls.slice('i-solar:'.length))
          if (!data) throw new Error(`[solar-icon-css] ${cls} is not in the Solar set`)
          // Same escaping @nuxt/icon used (escapeCssSelector)
          const selector = `.${cls.replace(/([^\w-])/g, '\\$1')}`
          return getIconCSS(data, { iconSelector: `:where(${selector})`, format: 'compressed' })
        }).join('\n')
      },
    })
    // First, where @nuxt/icon's <style> tags used to go (top of <head>)
    nuxt.options.css.unshift('#build/solar-icons.css')
  },
})
