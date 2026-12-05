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
| `climate` | on/off | target temperature stepper and HVAC mode | Temperature taps are batched (700ms) so IR units get one command. |
| `scene` | activate | | |
| `script` | run | | Never toggles: that would stop a running script. Shows "Running" while active. |

Locks, alarm panels and similar are deliberately left out: anyone at the
wall could operate them.

The domain list is `DEVICE_DOMAINS` (`shared/types/home.ts`), and which
actions each accepts is `DEVICE_ACTIONS` (`shared/utils/devices.ts`). Both the
server (validation) and the client (what a tap does, `tapAction`) read them.
Tile icons and labels per domain live in `app/utils/deviceDisplay.ts`.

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

Editing: Settings > Home panel (long-press the time, or "Edit devices" under
the tiles, which opens `/settings/home-panel` directly). Move up/down, remove, or "Add a device" to pick from
HA grouped by area. An entity on the panel that HA no longer reports is
skipped on the panel and flagged in Settings so it can be removed.

## Device routes

| Route | Body |
|---|---|
| `GET /api/devices` | All entities in `DEVICE_DOMAINS` (`Device`). |
| `POST /api/devices` | `{ entityId, action, value? }`. `action` must be in the domain's `DEVICE_ACTIONS`; `value` is the temperature for `set_temperature` or the mode for `set_hvac_mode`. |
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
