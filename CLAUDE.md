# HomeOverview

Nuxt 4 + Vue 3 + Tailwind CSS v4 project.

## Stack

- **Nuxt 4** — SSR/SPA framework
- **Vue 3** — component model
- **Tailwind CSS v4** — via `@tailwindcss/vite` Vite plugin; global import in `assets/css/main.css`
- **pnpm** — package manager

## Directory Layout

Follows Nuxt 4 `app/` directory convention:

```
app/
  pages/       # file-based routing
  components/  # auto-imported components
  composables/ # auto-imported composables
  layouts/     # layout components
assets/
  css/main.css # Tailwind entry (@import "tailwindcss")
```

## Dev

```bash
pnpm dev      # start dev server (port 3000)
pnpm build    # production build
pnpm start    # run the production build with .env loaded (what the frame should use)
pnpm preview  # preview production build
```

Production doesn't auto-load `.env` — use `pnpm start` (node --env-file) or
export the `NUXT_*` vars.

`nuxt.config.ts` aliases `pinia` to its ESM entry. Pinia's export map gives
the SSR build (`production` condition) a CJS file whose `require('vue')`
becomes a default import Vue lacks — every page 500s. Dev doesn't show it;
verify SSR changes with `pnpm build && pnpm start`. If another CJS dep does
the same, grep `.output/server/chunks/build/server.mjs` for `require$$`.

## Target device

The wall frame is a low-end device with a Chrome 106 WebView.

- `nuxt.config.ts` lowers CSS via Lightning CSS (`css.transformer`) and JS via
  `build.target` for Chrome 106. Without it, nested CSS (`&:hover` etc.) in SFC
  styles is silently dropped there. Tailwind runs as the Vite plugin; the
  PostCSS plugin is incompatible with the Lightning CSS transformer.
- Remote `@import url()` in CSS breaks Lightning CSS bundling — load external
  stylesheets via `app.head.link`. Fonts are self-hosted instead
  (`public/fonts/`; Figtree's `@font-face` in `assets/css/fonts.css`, a
  theme's extra face as a `/fonts/*.css` in `THEME_DETAILS.font`), so the
  first paint never waits on Google and the frame needs no internet.
- Frame-only CSS: `<html data-frame>` is set before first paint by a head
  script (`nuxt.config` `app.head`) when `window.HomeHQ` exists. The frame's
  UA is a generic Android WebView, so don't sniff it. Use it for layout.
- Effects: the same script sets `<html data-lite>` from the per-device
  performance mode (`effects`: off / auto = frame only, the default / fast;
  `liteEffects()` in `shared/utils/effects.ts`, Settings > Appearance).
  Backdrop blur goes through `--glass-blur` / `--scrim-blur`, which are
  `none` under `data-lite` (tint only); never a literal `backdrop-filter`.
  Decorative loops use `animation-play-state: var(--ambient-motion)`.
  Details: `docs/kiosk.md`.

## Scene Background

- `app.vue` owns the shader inputs (`SceneBackground` → WebGL layers). All
  shaders and `defaultAnchors` assume sunrise at 6:00 and sunset at 18:00;
  `toSolarHour()` remaps the real clock onto that scale using OWM sunrise/sunset,
  with twilight pinned to a real 1.5h (scene 18→22 after sunset, 4→6 before
  sunrise) and the remaining night stretched linearly.
  Keep new time-of-day logic on that 6/18 scale rather than real hours.
- Cloud preset comes from the current forecast entry's condition id
  (`presetForCondition()`); moon phase from `moonPhaseForDate()`. The moon's
  arc also follows phase (transit at 12h + phase × 24h, scene scale).
- Settings > Advanced > Scene debug panel (per device) opens a Tweakpane panel that can
  override hour, preset and moon. Turning it off returns the sky to real time.
- `useCloudLayer` integrates speed into its time uniform on the JS side; don't
  multiply elapsed time by speed in GLSL (speed changes would jump the clouds).
- One canvas, one WebGL context: `SceneBackground` calls `useSkyRenderer()`;
  it passes the returned renderer to each layer composable (`useStarLayer`,
  `useMoonLayer`, `useCloudLayer`, `useSunLayer`), which call `useSkyLayer()`.
  Layers must stay composables, not components: a DOM-less component's
  template is a comment in dev but nothing in production SSR, which breaks
  hydration (issue #2). Each layer draws
  into its own texture at its own `resolution` (DPR ignored) and `fps`, then
  textures are composited by `order` (stars 0, moon 1, clouds 2, sun 3). The
  composite only reruns when a layer redrew or visibility changed.
- Layer `visible` mirrors the shader's own visibility maths in JS (with
  `smoothstep` from `utils/math.ts`) — keep the two in sync. When nothing is
  visible the loop stops entirely.
- The composite blit deliberately reproduces the old separate-canvas look
  (layer texture = rgb·a, a²; emitted premultiplied). Don't "fix" it to a
  straight over without retuning — every glow would brighten.
- Current budgets: clouds 0.25×/10fps, sun 0.5×/10fps, moon 0.75× (still:
  `fps: 0` + `inputs`, redrawn only when its settings change), stars
  1×/10fps. Clouds are disabled via `CLOUDS_ENABLED` in SceneBackground.
- The loop sleeps on a timer until the next layer is due (no rAF every
  vsync); layers with the same fps share slots, so they composite together.
  The canvas itself is sized to the finest visible layer (0.5× by day, 1×
  while stars show); the browser's bilinear upscale matches the blit.
- Shader terms whose uniform weight is 0 (flares, altostratus, stratus) are
  behind `if (u_x > 0.0)`: same output, less per-pixel work. Keep it that way.
- Shared GLSL (hash/noise, precision header) lives in `app/utils/glslNoise.ts`
  and is interpolated into shader strings. Don't reintroduce the 2D
  `p * vec2(0.1031, 0.1030)` hash — it produces diagonal streaks.
- Cloud colour = `mix(ambient, lightCol, shade)` per layer; tune time-of-day
  look via those two colours, not per-layer constants.
- `useDateTime` is `useState`-backed and only starts ticking `onNuxtReady`.
  Anything time-based that's SSR-rendered must go through it, or the server
  value sticks after hydration (Vue doesn't patch attribute mismatches).

## Phones and tablets

- Side panel width and the link popover use viewport `@media` (48rem,
  64rem); the main column is a `@container`, so `SummaryHeader` (`@3xl:`)
  and `WeatherGlance` respond to the column. Keep those two in step.
  Fixed overlays must not live inside `.dashboard__main` (container
  containment traps them). Details: `docs/responsive.md`.

## Kiosk / Touch

- Runs on a wall-mounted touchscreen: global `user-select: none`,
  `-webkit-touch-callout: none`, `touch-action: manipulation` etc. on `html`
  in `main.css` (inputs opt back in). Don't repeat them per component. iOS
  needs `-webkit-user-select`, which survives only because `nuxt.config`
  targets iOS Safari in both `css.lightningcss.targets` and
  `build.cssTarget`. Details: `docs/responsive.md`.
- `plugins/linkPopover.client.ts` intercepts every external `<a>` click
  (capture phase) and opens `LinkPopover` instead of navigating. Opt out per
  link with `data-no-popover`. A `pointerdown` on such a link prefetches
  its preview (`useLinkPopover().prefetch`, used once by the next open).
- `/api/preview?url=` decides the mode: `reader` (Readability via linkedom),
  `iframe` (no article but no X-Frame-Options / restrictive frame-ancestors),
  else `fallback` (QR code via uqr). It refuses private/LAN hosts because the
  server can reach Home Assistant.
- Reader content renders in a `sandbox=""` srcdoc iframe (`utils/readerDocument.ts`)
  — that sandbox is the XSS boundary for third-party HTML; don't move it to v-html.
  Live iframes omit `allow-top-navigation` so sites can't frame-bust the kiosk.

## Live Home Assistant state

- `server/utils/haLive.ts` holds one WebSocket to HA (started on the first
  stream client): `get_states`, `subscribe_events` (state_changed) and
  `todo/item/subscribe` per list (lists created later subscribe on their
  first `state_changed`). Reconnects with 1s→30s backoff, and a 30s `ping`
  heartbeat drops half-open sockets. The HA token stays server-side.
  Updates whose mapped value didn't change (attribute churn) aren't sent.
- `GET /api/ha/stream` is SSE: a snapshot of everything known on connect,
  then `update` events (`HomeUpdate` in `shared/types/home.ts`), keepalive
  ping every 25s, `X-Accel-Buffering: no` for proxies.
- `plugins/haLive.client.ts` opens it after mount and calls the stores'
  `applyLight` / `applyDevice` / `applyPlayer` / `applyList` /
  `applyPanel`. A watchdog reopens it after 60s of silence (EventSource
  gives up for good on a 502, e.g. mid-deploy), on wake from off, and when
  the page becomes visible. REST routes remain for
  SSR and the manual refresh. Failure modes per hop: `docs/live-sync.md`.
- To-do edits address items by uid (`POST /api/todos` `{ action, entityId,
  item, rename? }`), then re-read the lists so they converge without the
  stream. Lists page UI (tap to tick with a 1.5s undo, long press for
  rename/delete via `useLongPressMenu`): `docs/reminders.md`.
- Raw HA → dashboard mapping lives once in `server/utils/haEntities.ts`; use
  it from both REST and live code.
- HA reports device state regardless of who changed it (Apple Home via
  Matter, the TV remote, etc.), so those changes stream through too.
- Names: `friendlyName()` falls back to HA's registries
  (`server/utils/haRegistry.ts`, loaded over the WebSocket) because
  placeholder states (`restored: true`) drop `friendly_name`. Never show a
  raw entity id.
- Side panel Home page = a household-wide ordered list of entity ids
  (`server/utils/panelConfig.ts`, `/api/ha/panel`, `stores/homePanel.ts`),
  edited in Settings. Default: TV + every light. Non-light domains are
  `DEVICE_DOMAINS` with per-domain `DEVICE_ACTIONS`
  (`shared/utils/devices.ts`). A tap on a climate tile starts cool or heat by
  the outside temperature (`server/utils/climateTap.ts`). Details:
  `docs/home-assistant.md`.
- Calendar = every HA `calendar.*` entity (local, CalDAV/iCloud…) minus a
  household hidden list (`server/utils/calendarConfig.ts`, Settings >
  Calendars). Stored as hidden ids so new HA calendars show by default.

## MCP server

- `/mcp` (`server/routes/mcp.ts`), stateless Streamable HTTP via
  `@modelcontextprotocol/sdk`. Auth (`server/utils/mcpAuth.ts`): a Cloudflare
  Access JWT (Managed OAuth, verified with `jose` against the team's certs,
  `iss` + `aud`) or the LAN bearer `NUXT_MCP_TOKEN`. Neither set = 404. Tools in
  `server/utils/mcpServer.ts`. Reads go through the app's own `/api/*` routes
  so the agent sees what the screen shows. Details: `docs/mcp.md`.
- Context is split: `general_context` (time, weather, calendar, todos),
  `home_context` (lights, TV, other panel devices) and `settings_context`.
  Mail isn't on the MCP (only email settings are): the inbox syncs over
  IMAP, and agents use their own mail access.
- Reminders: `list_todo_items`, `add_todo_item`, `update_todo_item`,
  `complete_todo_item`, `delete_todo_items`, `move_todo_item`. HA writes go
  through `server/utils/todos.ts` (shared with `POST /api/todos`); lists
  carry `supports` from HA's `supported_features`. Details: `docs/mcp.md`.
- Settings tools (`server/utils/mcpSettings.ts`): one `SETTINGS` registry
  entry per setting (`about`, `input`, `read`, `write`) builds both
  `settings_context` and `update_settings`; add a setting there. No
  passwords or API keys over MCP, and nothing that changes where a saved
  one is sent (server, username, address). Household settings go
  through Settings' own routes; the frame's per-device settings go out
  as a `{ kind: 'frameSettings' }` HomeUpdate only the frame applies, and come
  back in its `/api/kiosk/state` report. Shared rules:
  `shared/utils/deviceSettings.ts`. Details: `docs/mcp.md#settings`.
- Agent-provided content (the summary) goes through
  `server/utils/agentContent.ts`: Nitro storage mount `agent`, then a live
  `{ kind: 'summary' }` broadcast. `/api/updates` prefers it over its dummy
  data.
- The summary is one paragraph with up to 3 `<em id>` priority phrases,
  each with tap-to-open context (`SummaryParagraph` / `SummaryContext`).
  `set_summary` rejects anything over the limits via
  `server/utils/summaryValidation.ts`, using the same parser the page renders
  with (`shared/utils/summaryParser.ts`). The header's event count comes from
  the calendar, not the summary.
- `docs/summary-format.md` is bundled as a server asset and embedded in the
  `set_summary` description. It is the agent's writing spec.

## Email (IMAP)

- The inbox comes only from IMAP accounts (Settings > Email,
  household-wide), merged and filtered in `server/utils/emailFeed.ts`. Email
  is deliberately not on the MCP server (no `set_emails`, not in context;
  only account names/folders and hidden senders, via `update_settings`).
- `server/utils/imapSync.ts`: one imapflow connection per account, mailbox
  opened read-only (EXAMINE), IDLE events + 5 min poll, then a
  `{ kind: 'emails' }` HomeUpdate when the merged list changes.
- One message sent to several accounts (same Message-ID) is one entry with
  `copies`; read / unread / archive act on every copy. The page groups rows by account
  (feed `accounts`, Settings order) when there are two or more
  (`EmailSection` / `EmailItem`). Writes are read / unread / archive
  (`editEmail`, `POST /api/email/edit`, its own short read-write
  connection, UIDVALIDITY checked).
- Tap a row: `EmailReader` (shares `ReaderDialog` with `LinkPopover`),
  opening marks it read; Archive / Mark unread / Close. The body comes
  from `GET /api/email/body`, split by `server/utils/emailBody.ts` into
  the message and the replies it quotes (signatures and mail HTML
  dropped; paragraphs, headings, lists, data tables and rules kept as
  `EmailBlock`s), shown as a chat (`EmailChatMessage`, one bubble per message,
  household replies on the right) opened at the newest. Never render mail
  HTML on the page.
- Sender logos: bundled SVGs (`public/sender-logos/`, `SENDER_LOGOS` in
  `shared/utils/senderLogos.ts`), only for senders whose domain passed
  DMARC/DKIM per the topmost Authentication-Results
  (`server/utils/senderLogo.ts`). Never use images from the email.
- Long press > Hide this sender adds to a household-wide list
  (`server/utils/emailSenders.ts`); dashboard only, undone in Settings.
- Passwords are sealed with AES-256-GCM keyed from `NUXT_EMAIL_KEY`
  (`server/utils/secretBox.ts`) before hitting the `config` mount. Never
  return them to the page; blank on edit = keep. Details: `docs/email.md`.

## Seerr requests

- The Requests section of side panel page `media` (shown while Seerr is set up) lists Seerr's pending requests with Approve /
  Decline (Decline needs a second tap) and a long-press menu. Server-side
  only: `server/utils/seerr.ts` polls every 60s and broadcasts
  `{ kind: 'seerr', feed }`; approve/decline go through
  `POST /api/seerr/requests/:id`.
- Settings > Media saves URL + API key (`server/utils/seerrConfig.ts`), the
  key sealed with `NUXT_EMAIL_KEY` like IMAP passwords and never returned.
  Details: `docs/seerr.md`.

## Sonarr / Radarr

- Read-only sections of the `media` page under Seerr's requests:
  Downloading (queue), Coming up (7-day calendar), Recently added
  (imports). `server/utils/arr.ts` polls both every 60s, merges into one
  `ArrFeed`, broadcasts `{ kind: 'arr', feed }`. A failing server keeps its
  last lists. Season packs group by `downloadId`.
- Each server optional, saved in Settings > Media via
  `/api/arr/:service/config` (`server/utils/arrConfig.ts`), key sealed like
  Seerr's. Posters proxy through `/api/arr/poster/:service/:id` so the page
  never needs the key. `settings/ServiceServer.vue` is the shared
  address + key form (Seerr uses it too). Details: `docs/arr.md`.

## Wall frame kiosk

- The frame's WebView exposes `window.HomeHQ` (screen sleep/dim/wake,
  brightness). Always go through `useKiosk()`; it's undefined elsewhere.
  Reference and rules (origin lock, nothing runs while off): `docs/kiosk.md`.
- Long-pressing the header's time dims the screen (`useScreenDim`): the
  kiosk's native `dim()` on the frame, a `ScreenDimmer` overlay elsewhere.
  A tap wakes either.
- `plugins/kiosk.client.ts` runs frame-only automation (state reporting,
  wake catch-up, brightness, sleep schedule, idle and presence dimming).
  Presence and `screen` commands arrive on the live stream as `HomeUpdate`s.

## Home Assistant MQTT device

- `server/utils/mqttBridge.ts` (started by `server/plugins/mqtt.ts` when
  `NUXT_MQTT_URL` is set) announces the frame via MQTT discovery: Screen and
  Theme selects, Brightness number. Details: `docs/mqtt.md`.
- Commands reuse existing paths: screen/brightness as `screen` HomeUpdates
  (like MCP `control_screen`), theme via `setTheme()`. State comes back from
  the frame's `/api/kiosk/state` reports (`onFrameStatus()`) and `theme`
  HomeUpdates, so HA sees what actually happened. No kiosk app changes.
- Theme options come from `THEMES` in `shared/types/theme.ts`.

## Layouts by time of day

- The main column's content depends on `useLayoutStore().active`:
  `weekday` (catch-up paragraph and news, unchanged), `weekdayEvening`
  (`LeadTomorrow` + `LeadTonight`), `weekendDay` (`LeadWeather`,
  `LeadPlans`), `weekendEvening` (`LeadFeature`), `night`
  (`LeadNightClock` instead of the header). Lead sections live in
  `components/lead/`. Rules in `shared/utils/layouts.ts` (`layoutAt`):
  evenings and nights follow what tomorrow is (Fri night = weekend).
- Household schedule, day-off calendars and holiday mode:
  `server/utils/layoutConfig.ts`, `GET/PUT /api/layouts` (PUT is partial),
  live `{ kind: 'layouts' }`, Settings > Layouts, MCP `update_settings`
  `layouts`. Long press the greeting to pick one by hand (`LayoutPicker`).
- "Tomorrow" counts from the layout day (`useLayoutDate`), so at 1am it's
  the day about to start. Email is hidden outside `weekday` except the
  agent's `Summary.urgent` (`LeadUrgentEmails`). Details: `docs/layouts.md`.

## Settings and side panel

- Settings is a page, `/settings/:section?` (`pages/settings/[[section]].vue`),
  opened from the bottom-left `OpenSettingsButton` or "Edit devices" (which
  becomes "Open settings", the only way in, while the button is hidden:
  household-wide, `/api/settings-button`, Settings > Appearance). Sections
  are entries in its `SECTIONS` list, each a component in
  `components/settings/` (auto-imported as `Settings*`), built from
  `SettingsGroup` / `SettingsRow` / `SettingsItem` / `SettingsButton` /
  `SettingsIconButton`. Responsive: one column with section pills under
  48rem. Details and how to add a section: `docs/settings.md`.
- Per-device settings live in `stores/settings.ts` (localStorage key
  `home-overview:settings`), loaded in `app.vue` `onMounted` (any route) so
  SSR and hydration use defaults. Add a setting to
  `shared/utils/deviceSettings.ts` (fields, defaults, validation) plus a
  `SettingsRow`.
- `BuildStamp` (bottom right of Settings) shows the build's commit and
  time, and turns red when the page's bundle (`__PAGE_BUILD__`) is older
  than the server's (`runtimeConfig.public.build`). Details:
  `docs/settings.md`.
- The settings page is SSR'd: branch templates on `useOnFrame()`, never
  `useKiosk().available` (server and frame would render different DOM).
- The dashboard is rendered by `app.vue` (`DashboardPage`), not by its
  route (`pages/index.vue` is a placeholder), and is only hidden while
  Settings is open (`content-visibility: hidden`, out of the flow), so
  coming back needs no rebuild or relayout. Its code reacts to the `shown`
  prop, not `onActivated`; its elements stay in the document, so scope DOM
  queries. Settings is kept alive (`NuxtPage` `keepalive.include`), with
  timers and listeners in `onActivated` / `onDeactivated`, and its section
  remounts per visit (`visit` key) so it refetches.
  Details: `docs/settings.md#kept-alive`.
- Side panel page order is household-wide: `SIDE_PAGE_KEYS`
  (`shared/utils/sidePages.ts`), `GET/PUT /api/side-pages`, live
  `{ kind: 'pages' }` update, `stores/sidePages.ts`, Settings > Panel pages.
  Integration pages (Media: Seerr/Sonarr/Radarr) stay hidden until set up: a check in
  `PAGE_REQUIREMENTS` (`server/utils/sidePageConfig.ts`), `setup` in
  `SIDE_PAGE_DETAILS`, and `publishSidePages()` on save/remove.
  Details: `docs/side-panel.md`.
- Pull to refresh (Lists, Email, Media): wrap the page's slot content in
  `PullToRefresh` with the store's `refresh()` (`fetchFresh` → the route
  with `?fresh`, which reads the source now). Passive touch listeners plus
  `overscroll-behavior-y: none`; transforms only. Details:
  `docs/side-panel.md#pull-to-refresh`.
- Side panel: pinned open (no handle) at `>= 64rem` unless `data-frame`;
  under 48rem (not the frame) a full-page shade pulled down from a top-right
  chevron (`usePanelDrag` axis `'y'`); otherwise tucked off the right edge with a 1rem handle strip in its own
  padding. The handle taps or drags (`usePanelDrag`: inline transform while
  dragging, settles by flick speed or past halfway, then hands back to
  `panelOpen` and the CSS transition). `panelMode` is `overlay` (transform only) or `resize` (animates
  the main column's padding; heavier on the frame). `panelOpen` persists;
  transitions are enabled a frame after load so a restored panel doesn't
  slide in.

## Themes

- Every colour is a token in `main.css` `:root` (`--ink-rgb` + `--ink-10…100`,
  `--surface`, `--tile-on`, `--tone-*`…). Don't add literal colours to
  components; add or reuse a token. Alpha variants use
  `rgba(var(--x-rgb), a)`: no `color-mix()` on Chrome 106.
- A theme is `:root[data-theme="<id>"]` in `assets/css/themes/<id>.css`
  (loaded for every id in `THEMES`), its id in `THEMES` and
  `THEME_BACKDROPS` (`shared/types/theme.ts`: `sky`, `photo` or `none`;
  only `sky` runs WebGL) and an entry in `THEME_DETAILS` (`utils/themes.ts`,
  `font` = a stylesheet loaded only while it's on).
- Themes: Sky (`default`), Ink (newspaper front page, `components/ink/`,
  `docs/themes.md#ink`; was `paper` until Dec 2026, the stored value moved
  to key `theme-id` with a one-time paper→ink migration),
  Paper (cut paper, `components/paper/`, `docs/themes.md#paper`), Linen (embroidery, `components/linen/`,
  `docs/themes.md#linen`), Night (clock dial, `components/night/`,
  `docs/themes.md#night`), Bauhaus (edge-to-edge poster,
  `components/bauhaus/`, `docs/themes.md#bauhaus`), Gallery, Christmas (advent calendar,
  `components/christmas/`, `docs/themes.md#christmas`; falling snow, paused
  through `--ambient-motion` under `data-lite`), HUD (translucent
  layers with thin line work; Geist Mono + Pixel; `HudDecor` day tape,
  `HudHeader` replaces `SummaryHeader`, real data only; own type scale and
  row layouts, see `docs/themes.md#hud`).
- A theme can supply its own components (header, decoration, the main
  column per layout) in `THEME_PARTS` (`app/utils/themeParts.ts`), rendered
  by `<ThemePart name>` with the default in its slot; draw headers from
  `useGreeting`, `useNextEvent` and `useHeaderPress`; each gets the current
  `layout`. Never branch on the theme id in a component. `<html>` also has
  `data-layout` for CSS. Details: `docs/themes.md#theme-parts`.
- A theme can expose its own colours: slots and presets in `THEME_COLOURS`
  (`shared/utils/themeColours.ts`), saved per theme, written onto `<html>`
  as tokens (HUD today). Defaults live there, not in the theme's CSS.
  Details: `docs/themes.md#theme-colours`.
- Background photo: one household setting for every `photo` theme
  (Gallery today). Upload, one Unsplash photo, or Unsplash search results
  rotated on a timer (`server/utils/backdrop.ts`, only calls Unsplash
  while a photo theme is on). Key sealed like Seerr's; live
  `{ kind: 'backdrop' }` update; `PhotoBackdrop.vue` crossfades with
  opacity only. Settings > Appearance shows it for photo themes. Details:
  `docs/backdrop.md`.
- A theme can have its own icons: a collection in `THEME_ICON_SETS`
  (`app/utils/themeIcons.ts`: Ink, Paper and Christmas = Phosphor in three
  weights, Linen = Solar stitched, Night = Tabler, Bauhaus = Material
  Symbols, HUD = Pixelarticons; Sky and Gallery keep Solar) and
  drawings in `app/assets/icons/<theme>/` (its `weather/` folder only shows
  in weather displays: use `<WeatherIcon>` for conditions). CSS only, from
  `modules/solarIconCss.ts`, one sheet per theme, linked while it's on. Details: `docs/themes.md#theme-icons`.
- Household-wide, not per device: Nitro `config` mount via
  `server/utils/themeConfig.ts` (`getTheme`/`setTheme`, used by MQTT too),
  `GET/PUT /api/theme`, live `{ kind: 'theme' }` update, `useThemeStore()`
  (`setTheme(id)` / `applyTheme(id)`). SSR'd, so no flash. Details:
  `docs/themes.md`.

## News feeds

- The feed list is household-wide, not per device: Nitro storage mount
  `config` (`.data/config/feeds`), defaults in `server/utils/feedConfig.ts`.
  Edited in Settings > News (`components/settings/NewsFeeds.vue`) via `GET/PUT /api/feeds`. Saves
  broadcast `{ kind: 'news' }` so dashboards `refreshNuxtData('news')`.
- `GET /api/news` merges feeds server-side. Feed fetching (`server/utils/rss.ts`,
  cached per URL) is server-only. There is deliberately no route that fetches
  an arbitrary URL; new feed URLs go through `parsePublicUrl` (blocks LAN hosts,
  since the server can reach Home Assistant) and must parse as RSS/Atom.
- Relative times ("12m ago") use `useDateTime().now`, not `Date.now()`, so SSR
  and hydration match. A mismatch there broke hydration of other handlers.

## Icons

- Solar set from the local `@iconify-json/solar` (no internet needed).
  Always use `<AppIcon name="…" />`: it appends `-linear`, or `-bold` when
  `bold` is set, and renders `<span class="iconify i-solar:…">`.
- Linear is the default; `bold` is reserved for on/active states (active tab,
  light on).
- New icons must be added to `SOLAR_ICONS` in `utils/solarIcons.ts` (both
  `-linear` and `-bold` variants must exist; the build fails otherwise).
  Browse names at https://icon-sets.iconify.design/solar/.
  `modules/solarIconCss.ts` writes every entry's CSS into a stylesheet
  `app.vue` links; that CSS is what draws the icon, so an unlisted name draws
  nothing. It also needs a stand-in in every `THEME_ICON_SETS` entry.
  `@nuxt/icon` isn't a module any more (its runtime fetched and
  styled icons on first render); the package stays installed only for
  `@iconify/utils`.

## Conventions

- Components are auto-imported — no manual imports needed.
- Composables in `app/composables/` are auto-imported.
- Env vars prefixed `NUXT_PUBLIC_` are exposed to the client; others are server-only.
- Tailwind configuration lives in CSS via `@theme` directives (no `tailwind.config.*` file needed for v4).
