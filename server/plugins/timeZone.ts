// Runs the server on household time (server/utils/timeZone.ts). Node picks
// up a change to TZ straight away, so this covers every Date from here on.
export default defineNitroPlugin(() => {
  process.env.TZ = HOUSEHOLD_TIME_ZONE
})
