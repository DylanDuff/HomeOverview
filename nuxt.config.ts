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
  css: ['~/assets/css/main.css'],
  postcss: {
    plugins: {
      '@tailwindcss/postcss': {},
    },
  },
})
