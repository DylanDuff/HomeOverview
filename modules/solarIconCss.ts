import { readFileSync } from 'node:fs'
import { addTemplate, defineNuxtModule, resolveModule } from 'nuxt/kit'
import { SOLAR_ICONS } from '../app/utils/solarIcons'

// Writes the CSS for every icon AppIcon can draw (SOLAR_ICONS, -linear and
// -bold) into one stylesheet that ships with the page. @nuxt/icon's CSS
// mode otherwise builds each icon's rule the first time it renders: fetch
// the icon from /api/_nuxt_icon, then insert a <style> at the top of
// <head>, which restyles the whole document. Opening Settings or a dialog
// did that for every icon it hadn't shown yet. With the rules already in a
// stylesheet, @nuxt/icon finds the selectors and does nothing.
//
// The rules come from the same getIconCSS call and options @nuxt/icon uses
// at runtime (:where() selector, compressed), so icons look the same.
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
          // Same escaping as @nuxt/icon's escapeCssSelector
          const selector = `.${cls.replace(/([^\w-])/g, '\\$1')}`
          return getIconCSS(data, { iconSelector: `:where(${selector})`, format: 'compressed' })
        }).join('\n')
      },
    })
    // First, like the <style> tags @nuxt/icon inserted at the top of <head>
    nuxt.options.css.unshift('#build/solar-icons.css')
    // The server doesn't inline these again for icons in the first render
    nuxt.hook('icon:serverKnownCssClasses', (known) => {
      known.push(...classes)
    })
  },
})
