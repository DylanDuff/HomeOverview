// Works out the background photo (server/utils/backdrop.ts) on boot, and
// starts topic rotation if a photo theme is on.
export default defineNitroPlugin((nitroApp) => {
  restartBackdrop().catch(() => {})
  nitroApp.hooks.hook('close', () => {
    stopBackdrop()
  })
})
