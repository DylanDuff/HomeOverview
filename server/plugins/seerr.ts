// Starts polling Seerr (server/utils/seerr.ts) if a server is saved.
// With none it does nothing until one is added in Settings > Media.
export default defineNitroPlugin((nitroApp) => {
  restartSeerrSync().catch(() => {})
  nitroApp.hooks.hook('close', () => {
    stopSeerrSync()
  })
})
