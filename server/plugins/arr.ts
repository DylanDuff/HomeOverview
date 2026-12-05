// Starts polling Sonarr / Radarr (server/utils/arr.ts) if either is saved.
// With neither it does nothing until one is added in Settings.
export default defineNitroPlugin((nitroApp) => {
  restartArrSync().catch(() => {})
  nitroApp.hooks.hook('close', () => {
    stopArrSync()
  })
})
