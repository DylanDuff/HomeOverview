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

## How the app uses it

- `composables/useKiosk.ts`: typed, feature-checked wrapper. Reactive
  `screen` state from `homehq:state`, and `run(command)` for agent commands.
- `plugins/kiosk.client.ts` (frame only):
  - Reports screen state and brightness to `POST /api/kiosk/state` (shown to
    agents in MCP `home_context` and to Home Assistant over MQTT, see
    `docs/mqtt.md`).
  - On wake from off: re-syncs the clock and refreshes all data.
  - Applies brightness, the nightly sleep schedule (edge-triggered at the
    sleep minute, then `sleep(nextWake)`), idle dimming, and dim-while-away
    from a Home Assistant person or motion sensor.
- `plugins/haLive.client.ts`: reopens the live stream on wake from off (and
  whenever it goes silent, see `live-sync.md`), and applies `screen` commands
  from MCP `control_screen` and MQTT. Brightness commands set the frame's
  brightness setting, so they persist and are reported back.
- `composables/useSkyRenderer.ts`: the WebGL sky stops while the screen isn't
  awake.
- Settings (per device, localStorage): Settings > Screen. Only shown when
  the bridge exists (`useOnFrame()`). On the frame the settings page returns
  to the dashboard after 5 minutes untouched.
