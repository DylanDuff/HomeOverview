# Layouts by time of day

The dashboard changes what leads the main column with the time of day and
the kind of day. Every layout keeps the greeting (or, at night, the clock)
and the side panel; each one leads with the section that matters then.
Picked by a fixed schedule, not by an agent.

| Layout | When (default) | Main column | Panel opens on |
|---|---|---|---|
| `weekday` | Working days, 5am to 5pm | Greeting with event and email counts, weather, catch-up paragraph, News. Unchanged from before layouts | First page |
| `weekdayEvening` | 5pm to 10pm before a working day (Sun to Thu) | One-line greeting ("Nothing else on tonight."), **Tomorrow** (first event, weather, reminders due, the rest of the day) beside **Tonight** (newest in the library, Turn on the TV), urgent emails | Home |
| `weekendDay` | Days off, 5am to 5pm | One-line greeting ("Nothing booked until 2pm."), **The day outside** (3-hourly forecast with a one-line read), **Plans** (later today, tomorrow, the shopping list), urgent emails, News | First page |
| `weekendEvening` | 5pm to midnight before a day off (Fri, Sat, holiday eves) | One-line greeting ("Tomorrow starts at 10am."), **Feature** (newest in the library, large, with the TV button) and what else is new, urgent emails. Falls back to the catch-up paragraph until Sonarr or Radarr has imported something | Media |
| `night` | 10pm (midnight before a day off) until 5am | **Night clock** in place of everything: the time, tomorrow's first event and weather, lights still on with Turn off, urgent emails | Home |

Mock-ups Dylan approved (round 2): the "Time-of-day dashboard layouts"
canvas artifact. Round 1 (same sections reshuffled) was rejected as doing
the same thing every time.

## Picking the layout

`layoutAt(now, config)` in `shared/utils/layouts.ts`:

- The **layout day** starts at `dayStart`. Before it, it's still the
  previous day's night (`layoutDay()`).
- A **day off** is Saturday, Sunday, a date in `daysOff`, or any day up to
  `holidayUntil` (holiday mode).
- Day: `weekendDay` if today is a day off, else `weekday`.
- From `eveningStart`: `weekendEvening` if **tomorrow** is a day off, else
  `weekdayEvening`. So Friday evening is a weekend one and Sunday evening
  a weekday one.
- From `nightStart` (tomorrow a working day) or `lateNightStart` (tomorrow
  a day off): `night`. A time earlier than `dayStart` means after midnight.

`stores/layout.ts` runs it on `useDateTime().now`, so SSR and hydration
agree. The server runs on household time (`server/plugins/timeZone.ts`:
`TZ` if set, else Australia/Sydney). A browser in another zone would still
work out a different layout, so the page keeps the one the server rendered
(`rendered-layout` in the payload) until it has hydrated, then switches.
Hydrating a different layout leaves parts of both on the page. The store
re-reads `/api/layouts` every 30 minutes and whenever the calendar changes,
since days off come from calendars.

"Tomorrow" in the lead sections and the greeting counts from the layout
day (`useLayoutDate`, `useDayEvents`, `useForecastDay`), so at 1am the
night clock talks about the day about to start.

## Schedule, days off and holiday mode

Household-wide, in the `config` storage mount (`layout-schedule`):

```ts
interface LayoutSchedule {
  dayStart: string        // "05:00"
  eveningStart: string    // "17:00"
  nightStart: string      // "22:00", before a working day
  lateNightStart: string  // "00:00", before a day off
  dayOffCalendars: string[] // HA calendar ids whose all-day events are days off
  holidayUntil: string | null // YYYY-MM-DD, holiday mode through that day
}
```

- `GET /api/layouts` returns `{ schedule, daysOff }`. `daysOff` is every
  date covered by an all-day event in `dayOffCalendars`, from yesterday
  for the next two weeks (`server/utils/layoutConfig.ts`, events from
  `server/utils/calendarEvents.ts`, shared with `/api/calendar`). A
  day-off calendar can be hidden from the agenda and still count.
- `PUT /api/layouts` takes any fields; the rest keep their value. Bad
  times are ignored, unknown calendars dropped. Saving sends
  `{ kind: 'layouts', config }` to every dashboard.
- Settings > Layouts (`settings/Layouts.vue`): holiday mode (on = the next
  7 days, date editable), the four times, and a Day off / Ignore toggle per
  calendar.
- MCP: `update_settings` `layouts` takes the same fields;
  `settings_context` adds `holidayMode`, `showingNow` and
  `upcomingDaysOff` ([mcp.md](mcp.md#settings)).

## Picking by hand

Long press the greeting ("Good night" on the night clock, the date on
HUD, which has no greeting) for
`LayoutPicker`: follow the schedule, or any layout. A picked layout holds
on that screen until the schedule moves to a different layout, then the
schedule takes over again. Not saved.

## Email outside weekday daytime

Only the weekday layout counts or lists email on the main page. In the
others, the one way an email shows is the summary's `urgent` list
(`Summary.urgent`, at most 2), written by the agent that publishes the
summary from its own mail access ([summary-format.md](summary-format.md#rules-urgent-emails)).
`LeadUrgentEmails` shows it as a "Can't wait till morning" card. The Email
page in the side panel is unchanged.

## Adding or changing a layout

1. Add the key to `LAYOUT_KEYS` and `LAYOUT_DETAILS` (label, panel page).
2. Decide when it shows in `layoutAt()`, and a schedule field if it needs
   one (`LayoutSchedule`, `completeLayoutSchedule`, Settings > Layouts, the
   MCP `layouts` input).
3. Add its branch to `DashboardPage.vue`'s main column, and its greeting
   line to `SummaryHeader.vue`'s `compactLine` (or reuse `weekday`). HUD
   shows `HudHeader` instead, cut down to the clock, weather and next event
   in every layout but `weekday`.
4. Lead sections are components in `components/lead/` on `LeadCard`, and
   size to the column (`@container`), not the viewport.
