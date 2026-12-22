// Where the household is. The server renders times, "today" and the layout
// for the time of day (shared/utils/layouts.ts), so it has to run in the
// frame's zone, and a container's clock is UTC unless TZ says otherwise.
export const HOUSEHOLD_TIME_ZONE = process.env.TZ || 'Australia/Sydney'
