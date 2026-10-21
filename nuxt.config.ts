import tailwindcss from '@tailwindcss/vite'

// The wall frame's WebView is Chrome 106. It lacks CSS nesting (112),
// color-mix() (111) and oklch() (111); Lightning CSS lowers all three, in
// both dev and build, so nested rules in SFC styles aren't silently dropped.
const FRAME_CHROME_VERSION = 106

export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  modules: ['@pinia/nuxt', '@nuxt/icon'],
  icon: {
    // Served from the locally installed @iconify-json/solar package, so the
    // wall display never needs internet access for icons
    serverBundle: { collections: ['solar'] },
  },
  imports: {
    dirs: ['app/stores'],
  },
  runtimeConfig: {
    handoffToken: '',
    haToken: '',
    openWeatherKey: '',
  },
  devtools: { enabled: true },
  app: {
    head: {
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Figtree:ital,wght@0,300..900;1,300..900&display=swap',
        },
      ],
    },
  },
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()],
    css: {
      transformer: 'lightningcss',
      lightningcss: {
        targets: { chrome: FRAME_CHROME_VERSION << 16 },
      },
    },
    build: {
      target: [`chrome${FRAME_CHROME_VERSION}`],
      cssMinify: 'lightningcss',
    },
  },
})
