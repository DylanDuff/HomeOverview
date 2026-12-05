// Starts IMAP sync (server/utils/imapSync.ts) for any saved email accounts.
// With none it does nothing until one is added in Settings > Email.
export default defineNitroPlugin((nitroApp) => {
  startEmailSync()
  nitroApp.hooks.hook('close', () => {
    stopEmailSync()
  })
})
