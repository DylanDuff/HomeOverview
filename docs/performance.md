# Performance

The wall frame is a low-end Android WebView (Chrome 106). This page records
what costs time there, what was done about it, and the rules that keep it
cheap. Measured Dec 2026 against a production build (`pnpm build`).

## How it was measured

- Production build served with `node .output/server/index.mjs`, a fake
  Home Assistant (REST + WebSocket on `home-assistant.thinky:8123` via
  `/etc/hosts`), fake Seerr / Sonarr / Radarr, a fixed OpenWeather forecast
  and RSS feeds, and an injected email feed. `window.HomeHQ` was stubbed so
  the page took its frame paths (`data-frame`, `data-lite`).
- Idle cost: 15 s with the page open, CPU time summed over every Chromium
  process (renderer, GPU, compositor), at real CPU speed. Headless Chromium
  runs WebGL in software (SwiftShader), so sky numbers are a proxy for GPU
  work rather than the frame's real figure. DevTools CPU throttling
  busy-spins and can't be used for a CPU number.
- Taps: 6x CPU slowdown, the tap dispatched inside the page (Playwright's
  own click checks add main-thread work a finger doesn't), timed from the
  tap to the second animation frame after the result is in the DOM.
- Visual checks: screenshots of 4 themes x frame and phone sizes x home,
  every panel page, every Settings section, back to home and the link
  dialog, old build against new, compared per pixel. The sky was compared
  separately with a fake clock and seeded stars.

## Where the time went

Every theme except Sky idles at about zero: nothing polls, animates or
re-renders while the page sits there. So the sluggishness was in taps:

| Tap (6x CPU) | Cause |
|---|---|
| Back from Settings | The whole dashboard (header, updates, news, all five panel pages) was rebuilt from scratch |
| Opening Settings, a Settings section, a dialog | Each icon shown for the first time was fetched from `/api/_nuxt_icon`, then a `<style>` was inserted at the top of `<head>`, restyling the page. Going through Settings once: 11 requests, 22 restyles |
| Settings sections | The Settings page itself was rebuilt for every section |

Sky (the default theme) was also the one continuous cost: a rAF every
vsync, a moon redrawn twice a second though it only moves once a minute,
a full-size composite by day when no visible layer needs it, and shader
maths for layers whose weight is 0.

## What changed

- **Pages kept alive** (`docs/settings.md#kept-alive`): the dashboard and
  Settings stay mounted while the other is shown, and both chunks preload
  on idle.
- **Icon CSS ships with the page** (`modules/solarIconCss.ts`): every
  `SOLAR_ICONS` entry's rule is in the stylesheet, so nothing is fetched
  or inserted at runtime. Same `getIconCSS` call @nuxt/icon used.
- **Sky** (`useSkyRenderer.ts`): timer-driven loop, shared fps slots, a
  still moon, canvas sized to the finest visible layer, zero-weight shader
  terms skipped. See CLAUDE.md, Scene Background.

## Second round

- **Dashboard kept laid out** (`docs/settings.md#kept-alive`): hidden with
  `content-visibility: hidden` under Settings instead of detached by
  `KeepAlive`. Back from Settings at 6x: about 120 ms → 57 ms.

## Rules

- New Settings code with timers or listeners: `onActivated` /
  `onDeactivated`, since it's kept alive. Dashboard code reacts to
  `DashboardPage`'s `shown` instead (`docs/settings.md#kept-alive`).
- New icons go in `SOLAR_ICONS`, or they cost a request and a restyle.
  `AppIcon` draws listed icons itself as the same `<span class="iconify
  i-solar:…">` `<Icon>` renders; `<Icon>` is only the fallback. Its
  per-instance setup re-sorted the list of every Iconify collection for
  each icon, about 33 ms per Settings section at 6x.
- New page code with timers or listeners: `onActivated` /
  `onDeactivated`, since pages are kept alive.
- New icons go in `SOLAR_ICONS`; that list's CSS is the only thing that
  draws icons. `AppIcon` renders the `<span class="iconify i-solar:…">`
  @nuxt/icon's `<Icon>` used to, and @nuxt/icon is no longer installed as
  a module: per instance it re-sorted the list of every Iconify collection
  (about 33 ms per Settings section at 6x), and its client runtime was
  about 40 KB of the first bundle.
- Nothing should run on a timer or animation frame while the page is idle
  on a non-sky theme. If something must poll, do it server-side and push
  over the live stream.
- Don't read or scroll layout in code that runs on a tap (scrollTop,
  clientWidth, scrollIntoView, getBoundingClientRect…): it forces the whole
  page to be styled and laid out before Vue's update can paint. Defer
  scroll fix-ups with `afterPaint()` (`app/utils/afterPaint.ts`). A
  `scrollIntoView` there cost 60 to 110 ms per Settings tap at 6x.
- Dialogs that load content start the request on `pointerdown`, not on
  the click: the email reader (`useEmailReader().prefetch`) and the link
  reader (`useLinkPopover().prefetch`). A press lasts about 100 ms, all of
  it overlapping the server's fetch.
- Live updates carry only real changes: `haLive.ts` drops a mapped
  state identical to the last one (`docs/live-sync.md#only-real-changes`).
- No third-party request before first paint. Fonts are self-hosted
  (`public/fonts/`, Figtree in the page CSS with its latin file
  preloaded); Google Fonts' stylesheet used to block rendering on a DNS
  lookup and two TLS handshakes.
- Sky layers: still layers use `fps: 0` with `inputs`; keep `visible` in
  step with the shader; put any uniform-weighted term behind
  `if (u_weight > 0.0)`.
