# Home Assistant via MQTT

The server exposes the wall frame to Home Assistant as one MQTT device,
**HomeView frame**, so scenes and automations can set its theme and control
its screen. It uses MQTT discovery, so the entities appear in HA on their own.

Code: `server/utils/mqttBridge.ts`, started by `server/plugins/mqtt.ts`.

## Entities

| Entity | Type | Values | Does |
|---|---|---|---|
| Screen | `select` | `awake`, `dim`, `off` | Wakes, dims or turns off the frame's screen |
| Brightness | `number` | 0 to 100 % | Sets the frame's brightness. Unknown while it follows the system setting |
| Theme | `select` | `THEMES` in `shared/types/theme.ts` | Sets the household theme on every dashboard |

All three report state back, so changes made on the frame (a tap waking it,
idle dim, the sleep schedule, Settings) show in HA too.

**`off` is one-way.** It turns the backlight off and the kiosk stops the page,
so nothing (MQTT included) can wake it until the power button or the frame's
nightly wake alarm. Use `dim` in automations that need to wake it again, e.g.
on presence. See `docs/kiosk.md`.

## Setup

1. Have an MQTT broker HA uses, e.g. the Mosquitto broker add-on with the
   MQTT integration. Create a user for HomeView (Mosquitto add-on: a HA user
   or the add-on's `logins`).
2. Set the env vars (Coolify: the app's environment variables) and redeploy:

   | Var | Default | |
   |---|---|---|
   | `NUXT_MQTT_URL` | empty (bridge off) | e.g. `mqtt://192.168.20.10:1883`, or `mqtts://` |
   | `NUXT_MQTT_USERNAME` / `NUXT_MQTT_PASSWORD` | empty | Broker login |
   | `NUXT_MQTT_DISCOVERY_PREFIX` | `homeassistant` | Must match the MQTT integration's |
   | `NUXT_MQTT_BASE_TOPIC` | `homeview` | Also forms the device id (`homeview_frame`) |

3. The device appears under Settings > Devices > MQTT as **HomeView frame**.

Example automation action:

```yaml
- action: select.select_option
  target:
    entity_id: select.homeview_frame_theme
  data:
    option: paper
```

## How it works

- **Topics.** Discovery is one retained device message at
  `<prefix>/device/homeview_frame/config`. Entities use
  `<base>/<entity>/state` (retained) and `<base>/<entity>/set`.
  `<base>/status` is `online`/`offline` (last will), which HA uses for
  availability. Discovery and state are re-sent when HA publishes `online` on
  `<prefix>/status` (HA restarted).
- **Commands reuse the app's own paths.** Screen and brightness are sent to
  the frame as `{ kind: 'screen' }` updates on the live stream, the same as
  MCP `control_screen`. Theme goes through `setTheme()`
  (`server/utils/themeConfig.ts`).
- **State comes from the frame.** The kiosk page reports screen state and
  brightness to `POST /api/kiosk/state`; `onFrameStatus()` in
  `server/utils/frameStatus.ts` forwards each report. Theme changes arrive as
  `{ kind: 'theme' }` updates via `onHomeUpdate()`. HA shows what the frame
  actually did, not what was asked.
- **Brightness persists.** A brightness command updates the frame's
  `brightness` setting (`plugins/haLive.client.ts`) rather than calling the
  bridge directly, so it survives a kiosk restart and is reported back.
- **Retained commands are ignored**, so a stray retained `set` can't replay on
  every reconnect.
- **No kiosk app changes.** Everything is in the web app; the frame only needs
  the dashboard open.

## Limits

- Screen state is in memory on the server: after a restart it is unknown in
  HA until the frame reports again (on load, or the next change).
- Only the frame acts on screen commands. If it isn't connected they are
  dropped, and HA keeps showing the last reported state.
- Testing without HA: run any broker (e.g. `mosquitto`), set `NUXT_MQTT_URL`,
  and watch with `mosquitto_sub -v -t 'homeassistant/#' -t 'homeview/#'`.
