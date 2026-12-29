# Home Assistant controls

The side panel's Home page shows Home Assistant entities the household picks
in Settings. Everything HA-specific stays on the server; the HA token never
reaches the browser.

## Supported entities

| Domain | Tile tap | Long press | Notes |
|---|---|---|---|
| `light` | toggle | brightness pill, plus white-temperature and colour swatches when the light supports them | Swatches come from `supported_color_modes` (`color_temp` with its kelvin range, `hs`/`xy`/`rgb*`, `white`). |
| `media_player` | TV card | | Only `MEDIA_PLAYER_ENTITY` (`media_player.tv`): the card is built around the Android TV Remote integration. |
| `switch`, `input_boolean`, `fan` | toggle | | |
| `cover` | toggle | | Detail line shows open/closed. |
| `climate` | off, or on in cool or heat by the [outside temperature](#climate-tap) | target temperature stepper and HVAC mode | Temperature taps are batched (700ms) so IR units get one command. |
| `scene` | activate | | |
| `script` | run | | Never toggles: that would stop a running script. Shows "Running" while active. |

Locks, alarm panels and similar are deliberately left out: anyone at the
wall could operate them.

The domain list is `DEVICE_DOMAINS` (`shared/types/home.ts`), and which
actions each accepts is `DEVICE_ACTIONS` (`shared/utils/devices.ts`). Both the
server (validation) and the client (what a tap does, `tapAction`) read them.
Tile icons and labels per domain live in `app/utils/deviceDisplay.ts`.

## Climate tap

Tapping a climate tile that's off starts it in cool when it's 20°C or more
outside, otherwise in heat. A plain `climate.turn_on` leaves the mode to
Home Assistant, which picked heat whatever the weather.

- The choice is made on the server (`tapHvacMode`, `server/utils/climateTap.ts`)
  when `POST /api/devices` gets `turn_on` for a climate device, so it uses the
  temperature at the moment of the tap. Change `COOL_FROM` there to move the
  switch-over point.
- The temperature is `weather.forecast_home`, the same reading HA's "Aircon –
  cool on hot weekday afternoons" automation uses (the aircon has no room
  sensor). If HA has none, the dashboard's own forecast is used; with neither,
  the tap fails and the device stays off.
- The target temperature is left as it was last set.
- A device without both `cool` and `heat` gets the plain `turn_on`.
- Long press still offers every mode, whatever the weather.

## Names

A state's `friendly_name` is missing whenever HA writes a placeholder state
(integration reloading, bulb offline; these carry `restored: true`).
Entities named after their device (`has_entity_name` with no name of their
own, e.g. Matter/Nanoleaf bulbs) then showed their raw entity id, such as
`light.nanoleaf_wi_fi_a19_a60`.

`server/utils/haRegistry.ts` keeps HA's entity, device and area registries
(loaded by the live connection over WebSocket, reloaded on
`*_registry_updated` events) and derives names the way HA does. The rule in
`friendlyName()` (`haEntities.ts`):

1. placeholder state: registry name, else `friendly_name`
2. otherwise: `friendly_name`, else registry name
3. last resort: the entity id prettified (`Nanoleaf Wi Fi A19 A60`)

REST routes call `ensureHaLive()` so the registry loads even before a
dashboard opens the stream.

## Panel layout

One layout for the household, like the news feeds: Nitro storage mount
`config`, key `home-panel` (`server/utils/panelConfig.ts`). Until someone
saves one it's the TV followed by every light.

| Route | Does |
|---|---|
| `GET /api/ha/panel` | Entity ids in display order. |
| `PUT /api/ha/panel` | Replaces the list. Ids must have a panel domain; at most 40. |
| `DELETE /api/ha/panel` | Back to the default. |
| `GET /api/ha/entities` | Everything that could go on the panel (`PanelCandidate`: name, domain, area). Hidden, disabled and config/diagnostic entities are left out. |

Saves broadcast `{ kind: 'panel', entities }` on the live stream, and the
stream sends the current layout on every connect, so a frame that was asleep
catches up.

Editing: Settings > Home panel (the settings button in the bottom-left corner, or "Edit devices" under
the tiles, which opens `/settings/home-panel` directly). The tile grid is at
least as tall as the page's visible area (`.control-grid`, `min-height:
100%`), so "Edit devices" is always below the fold and only shows once the
list is scrolled, however few devices there are. Move up/down, remove, or "Add a device" to pick from
HA grouped by area. An entity on the panel that HA no longer reports is
skipped on the panel and flagged in Settings so it can be removed.

## Device routes

| Route | Body |
|---|---|
| `GET /api/devices` | All entities in `DEVICE_DOMAINS` (`Device`). |
| `POST /api/devices` | `{ entityId, action, value? }`. `action` must be in the domain's `DEVICE_ACTIONS`; `value` is the temperature for `set_temperature` or the mode for `set_hvac_mode`. `turn_on` for `climate` [picks the mode](#climate-tap). |
| `POST /api/lights` | `{ entityId, brightness?, colorTempKelvin?, hue?, white? }`. Nothing toggles; brightness 0 turns off; one colour field at a time. |

Live updates: lights arrive as `{ kind: 'light' }`, everything in
`DEVICE_DOMAINS` as `{ kind: 'device' }`.

## Components

- `ControlGroup.vue`: renders the layout, owns the one open overlay.
- `LightControl.vue`: the square tile, used for lights and devices.
- `ControlOverlay.vue`: dimmed full-screen overlay with name and value;
  `BrightnessSlider.vue` and `ClimateControl.vue` build on it.
- `LightSwatches.vue` + `app/utils/lightColor.ts`: swatches. Their colours
  are the light's output (kelvin → RGB, hue → RGB), so they're data rather
  than theme colours.
- `components/settings/HomePanel.vue`: the Settings > Home panel section.

## Calendars

The dashboard calendar (`CalendarAgenda`, `CalendarUpNext`) shows events
from Home Assistant's calendar entities, so any calendar HA has works: the
local calendar, iCloud through the CalDAV integration, Google and so on.

Layout ("Up next", chosen from the prototypes in Dec 2026):

- The next timed event that hasn't ended is a large card with a countdown
  (`in 50m`, `in 2h 15m`, then `Tomorrow 12pm` / `Mon 7pm` past 12 hours).
  Once it starts the card reads "Happening now" and counts to its end.
  All-day events never take the card.
- Everything else still to come is one line per event (title, then start
  time, `All day`, or `to 23 Dec` for a run of days) under day headings:
  "Later today" when the card is today's, then Tomorrow, then dates. Ended
  events drop off; an all-day run that began earlier sits under today.
- With two or more calendars, rows get a dot and the card a tint in the
  calendar's `--calendar-n` colour (sorted by id, so colours are stable),
  and the card names the calendar. With one, no dots and an accent tint.
  The tint is a pseudo-element at low opacity, since `color-mix()` isn't on
  Chrome 106.
- Countdowns use `useDateTime().now`, so SSR and hydration agree. Time
  helpers are in `app/utils/calendarEvents.ts`.

- `GET /api/calendar` asks HA for `/api/calendars`, then each calendar's
  events from the start of the current month (for agents) to at least
  14 days ahead. The HA fetch
  is cached for a minute (keyed by path, so Refresh data's `?_v=` bypasses
  it). The client polls every 5 minutes, since calendar changes aren't on
  the live stream.
- Synced integrations add their own lag: CalDAV polls its server about
  every 15 minutes, so a new iCloud event can take that long to appear.
- Which calendars show is household-wide (`server/utils/calendarConfig.ts`,
  Settings > Calendars). It stores the hidden entity ids in the `config`
  mount (`hidden-calendars`), so a calendar added to HA later shows by
  default. The hidden list is applied after the cache, and saving
  broadcasts `{ kind: 'calendar' }` so open dashboards refetch at once.
- `GET /api/calendars` lists HA's calendars with `shown`;
  `PUT /api/calendars` takes `{ hidden: string[] }` and drops ids HA
  doesn't know.
- MCP `general_context` reads `/api/calendar`, so agents see only the shown
  calendars. `add_calendar_event` can still write to any HA calendar that
  supports creating events.
