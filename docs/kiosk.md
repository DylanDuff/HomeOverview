# Home HQ kiosk

The wall frame runs the dashboard inside the Home HQ Android kiosk (WebView
106, Android 8.1). The kiosk injects `window.HomeHQ`, which controls the
screen. In a normal browser it is undefined, and every feature below is a
no-op.

## Bridge reference

All calls are synchronous. Actions return `true` once accepted. The kiosk
applies them a moment later.

| Method | Returns | Does |
|---|---|---|
| `sleep(wakeAtMs?)` | boolean | Turns the screen off (backlight off). With `wakeAtMs`, a native alarm turns it back on. |
| `dim(wakeAtMs?)` | boolean | Black screen at minimum brightness. The page keeps running and a tap wakes it. |
| `wake()` | boolean | Clears dim or turns the screen on. Cancels a pending alarm. |
| `setBrightness(level)` | boolean | 0 to 1, or -1 for the system setting. Not kept across kiosk restarts. |
| `reload()` | boolean | Reloads the page. |
| `state()` | `'awake' \| 'dim' \| 'off'` | Current screen state. |
| `canTurnOff()` | boolean | Whether `sleep()` really turns off (true on this frame) or only dims. |

- `wakeAtMs` is epoch milliseconds (`date.getTime()`). Past or 0 sets no alarm.
- One alarm at a time. A new sleep or dim replaces it. `wake()` cancels it.
- Every change fires `homehq:state` on `window`, with `e.detail` as the state.

## Rules that shape the code

- **Origin lock.** The bridge only answers on the kiosk's saved URL origin,
  currently `http://192.168.20.19:3007`. If the frame moves to
  `http://homeview.thinky/`, update the kiosk's saved URL too, or every call
  returns `false`.
- **Nothing runs while off.** Timers, polling and the live stream stop. Use
  `sleep(wakeAtMs)` for anything that must turn the screen back on. A tap
  doesn't wake an off screen. Only the power button does.
- **Use dim when the page must stay live,** e.g. so Home Assistant presence
  can wake it.
- **No presence hardware on the frame.** Presence comes from Home Assistant.
- **Iframes can see the bridge.** Don't embed untrusted frames.

## Detecting the frame

The kiosk's user agent is a generic Android WebView one (Chrome 106 with
`wv`), shared with any other WebView app, so the app keys off the bridge
instead:

- **CSS:** a head script in `nuxt.config` (`app.head.script`, key
  `frame-flag`) sets `data-frame` on `<html>` when `window.HomeHQ` exists.
  The kiosk injects the bridge before page scripts run, so this lands before
  first paint and nothing flashes. Use `:root[data-frame]` for frame-only
  layout. Effects go through `data-lite` instead (next section).
- **Templates:** `useOnFrame()` (false during SSR and hydration).
- **Logic:** `useKiosk().available`.

## Performance mode (effects)

Costly effects are tokens in `main.css` that `:root[data-lite]` turns off:
`--glass-blur` (side panel, settings cards), `--scrim-blur` (link
popover, control overlay) and `--ambient-motion` (pauses Christmas's
falling snow). Whether `data-lite` is set depends on the
device's performance mode, Settings > Appearance > Performance
(`effects` in `stores/settings.ts`, per device because it's about the
hardware):

| Mode   | `data-lite`                 |
| ------ | --------------------------- |
| `off`  | never: every effect, even on the frame |
| `auto` | on the frame only (default) |
| `fast` | on every device             |

- The rule is `liteEffects(mode, onFrame)` in `shared/utils/effects.ts`.
  Missing or unknown values count as `auto`.
- The same head script that sets `data-frame` reads the mode from
  localStorage (`SETTINGS_STORAGE_KEY`) and sets `data-lite` before first
  paint. It inlines `liteEffects` as source (`toString()`), so keep that
  function self-contained.
- `app.vue` watches the setting after `settings.load()` and toggles the
  attribute, so a change applies without a reload.
- New effects the frame can't afford: add a token, set it to the cheap
  value under `:root[data-lite]`, never gate on `data-frame`.

## How the app uses it

- `composables/useKiosk.ts`: typed, feature-checked wrapper. Reactive
  `screen` state from `homehq:state`, and `run(command)` for agent commands.
- `composables/useScreenDim.ts`: long-pressing the header's time dims the
  screen by hand. On the frame it calls `dim()` (the kiosk wakes on a tap,
  and the idle/presence timers carry on as usual). Off the frame there's no
  backlight, so `ScreenDimmer.vue` lays a `--dim-overlay` cover over the
  page that a tap clears; taps within 500ms of dimming are ignored so the
  end of the long press doesn't undo it.
- `plugins/kiosk.client.ts` (frame only):
  - Reports screen state, brightness and its `FRAME_SETTING_KEYS` settings
    (`shared/utils/deviceSettings.ts`) to `POST /api/kiosk/state`, on load
    and whenever one changes (shown to agents in MCP `home_context` and
    `settings_context`, and to Home Assistant over MQTT, see
    `docs/mqtt.md`).
  - On wake from off: re-syncs the clock and refreshes all data.
  - Applies brightness, the nightly sleep schedule (edge-triggered at the
    sleep minute, then `sleep(nextWake)`), idle dimming, and dim-while-away
    from a Home Assistant person or motion sensor.
- `plugins/haLive.client.ts`: reopens the live stream on wake from off (and
  whenever it goes silent, see `live-sync.md`), and applies `screen` commands
  from MCP `control_screen` and MQTT. Brightness commands set the frame's
  brightness setting, so they persist and are reported back.
  `frameSettings` updates (MCP `update_settings`) change the frame's
  settings the same way; see `docs/mcp.md#settings`.
- `composables/useSkyRenderer.ts`: the WebGL sky stops while the screen isn't
  awake.
- Settings (per device, localStorage): Settings > Screen. Only shown when
  the bridge exists (`useOnFrame()`). On the frame the settings page returns
  to the dashboard after 5 minutes untouched.
