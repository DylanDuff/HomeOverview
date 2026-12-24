# Themes

The dashboard's colours all come from CSS custom properties ("tokens"). A
theme is a block that overrides some of them, plus a little metadata in JS.
The theme is **household-wide**: one setting on the server, shared by every
screen, changed from Settings or from Home Assistant (MQTT).

| Id        | Label | Look                                                        |
| --------- | ----- | ----------------------------------------------------------- |
| `default` | Sky   | White ink over the live WebGL sky                           |
| `ink`     | Ink   | A newspaper: Newsreader, charcoal on warm off-white, rules and column lines, no shadows or colour. [Details](#ink) |
| `paper`   | Paper | A desk under a cut-paper landscape that follows the daylight: tear-off calendar, index card, sticky notes, news clippings, Shantell Sans for handwriting. [Details](#paper) |
| `linen`   | Linen | Embroidery on oat linen: weather in a hoop, the day as a stitched thread, lights as sewn-on buttons, Cormorant Garamond. [Details](#linen) |
| `night`   | Night | A luminous clock face with today's events on its rim, dim amber on near-black, Barlow. [Details](#night) |
| `bauhaus` | Bauhaus | A poster from edge to edge: red, yellow and blue blocks, heavy black rules, Jost, weather as shapes. [Details](#bauhaus) |
| `gallery` | Gallery | The household background photo full screen (backdrop `photo`), white ink, tinted panel |
| `christmas` | Christmas | An advent calendar and countdown, the summary as a letter, gift tags, lights as baubles, garland, falling snow, Playfair Display. [Details](#christmas) |
| `hud` | HUD | Film instrument screen: one huge Geist Pixel clock over small all-capitals Geist Mono tables in shared-border cells, its own header, day tape along the top, colours chosen in Settings |

The HTML prototypes these came from: `/mnt/project-files/themes/prototypes/new-themes.html`
in the project's shared files.

## Where things live

| Piece                                   | File                                   |
| --------------------------------------- | -------------------------------------- |
| Theme ids, `ThemeId`, `isThemeId()`     | `shared/types/theme.ts`                |
| Label, hint, extra font, icon swaps per theme | `app/utils/themes.ts` (`THEME_DETAILS`) |
| A theme's own icons | `THEME_ICON_SETS` (`app/utils/themeIcons.ts`) and `app/assets/icons/<id>/`, turned into CSS by `modules/solarIconCss.ts`. [Details](#theme-icons) |
| Components a theme supplies itself (header, decoration, main column) | `app/utils/themeParts.ts` (`THEME_PARTS`), rendered by `ThemePart.vue` |
| Backdrop per theme (`sky` / `photo` / `none`), `themeBackdrop()` | `shared/types/theme.ts` |
| Default tokens                          | `app/assets/css/main.css` (`:root`)    |
| Theme overrides                         | `app/assets/css/themes/<id>.css`       |
| Stored value (Nitro `config` mount, key `theme-id`) | `server/utils/themeConfig.ts` |
| HTTP API                                | `server/api/theme.get.ts`, `theme.put.ts` |
| Client state                            | `app/stores/theme.ts` (`useThemeStore`) |
| Applies `data-theme`, draws the backdrop, loads the font | `app/app.vue`       |
| Background photo (shared by photo themes) | `docs/backdrop.md`                   |
| Picker                                  | `app/components/settings/Appearance.vue` |

## How a theme is applied

1. `useThemeStore()` fetches `GET /api/theme` during SSR (awaited in
   `app.vue`), so the first paint already has the right theme. No flash.
2. `app.vue` sets `<html data-theme="<id>">` with `useHead`. Theme CSS
   matches `:root[data-theme="<id>"]`, the same element as `:root`, so
   tokens built from other tokens (the `--ink-N` scale) resolve with the
   theme's values.
3. `themeBackdrop(id)` picks what's drawn behind the page. `sky` renders
   `SceneBackground`; `photo` renders `PhotoBackdrop` (the household
   background photo, see `docs/backdrop.md`); `none` renders neither: no
   canvas, no WebGL context, no render loop, and `body` shows `--page-bg`
   (plus `--page-texture`). Any new theme can opt into the photo by
   returning `photo` there; it gets the same settings and photo as Gallery.
   It lives in `shared/` because the server only rotates Unsplash photos
   while a `photo` theme is on.
4. `THEME_DETAILS[id].font`, when set, is a self-hosted font stylesheet
   (`public/fonts/<face>.css` with its `.woff2` files beside it) that
   `app.vue` adds to the head only while that theme is on (Bauhaus:
   `/fonts/jost.css`, Christmas: `/fonts/playfair-display.css`, HUD:
   `/fonts/geist.css`). To add a face, save the CSS Google Fonts serves to a
   Chrome 106 user agent and its files, with the URLs pointed at `/fonts/`.
5. Changes reach every open dashboard as a live update
   `{ kind: 'theme', theme }` on `/api/ha/stream`, which
   `plugins/haLive.client.ts` passes to `applyTheme()`. The stream's
   on-connect snapshot includes the theme, so a frame waking from sleep
   catches up.

## API

```ts
// Client (Pinia)
const theme = useThemeStore()
theme.theme            // ThemeId, reactive
theme.details          // THEME_DETAILS entry for it
await theme.setTheme('ink')   // saves for the household; false if it failed
theme.applyTheme('ink')       // local only: a change the server already made

// Server
await getTheme()                // ThemeId (default when unset or invalid)
await setTheme('ink')         // saves, then broadcasts { kind: 'theme' }
```

HTTP: `GET /api/theme` returns the id as JSON; `PUT /api/theme` with
`{ "theme": "ink" }` sets it (400 for an unknown id).

Home Assistant integration (MQTT select entity) builds its options from
`THEMES` and calls `setTheme()`, and listens for the `theme` update to report
changes made from Settings.

## Tokens

Defined once in `main.css` `:root`. Components use only these (or the
`--ink-N` scale), never literal colours. The exceptions are deliberate: the
QR code and the live-site iframe background stay white.

| Token                                   | Role                                                   |
| --------------------------------------- | ------------------------------------------------------ |
| `--ink-rgb`, `--ink-10`…`--ink-100`     | Foreground and its opacity steps (text, lines, fills)  |
| `--inverse-rgb`, `--inverse`            | Opposite of ink: text on solid ink fills               |
| `--color-scheme`                        | `dark` / `light`, for native inputs and the reader     |
| `--page-bg`                             | Behind everything (hidden under the sky in Sky)        |
| `--surface`, `--surface-popover`, `--surface-edge` | Opaque sheets and panels, link popover      |
| `--scrim`                               | Dims the page behind sheets and popovers               |
| `--shadow-overlay`, `--shadow-panel`, `--shadow-card` | Full `box-shadow` values (`none` allowed) |
| `--glass`, `--glass-edge`, `--glass-outline` | Side panel over the sky                           |
| `--tile`, `--tile-edge`                 | Smart home tiles                                       |
| `--tile-on`, `--tile-on-edge`, `--tile-on-icon`, `--tile-on-text`, `--tile-on-detail` | A light that's on |
| `--media-rgb`                           | Playing media tile                                     |
| `--selected`, `--on-selected`           | Chosen option in a segmented control                   |
| `--accent-rgb`, `--accent`, `--on-accent` | Today, calendar highlights                           |
| `--control-accent`                      | Native slider `accent-color`                           |
| `--level-fill`, `--on-level-fill`, `--level-track` | Brightness slider                           |
| `--danger-rgb`, `--danger`              | Errors, muted state                                    |
| `--rain`, `--link`                      | Rain chance, links in the reader                       |
| `--calendar-1`…`--calendar-5`           | Per-calendar bars when several calendars show          |
| `--radius-sm`…`--radius-4xl`           | Tailwind's corner scale; themes may override it        |
| `--radius-pill`, `--radius-round`       | Fully rounded ends (999px) and circles (50%)           |
| `--media-on`, `--media-on-edge`         | Playing media tile's fill and edge (default: `--media-rgb` tint) |
| `--font-body`, `--font-display`         | Body face (Figtree), and the header greeting's         |
| `--display-weight`, `--display-style`, `--display-tracking` | Greeting weight, style (`italic` in Christmas) and letter spacing |
| `--rule`, `--rule-width`                | Rule under section labels (Latest updates, News)       |
| `--priority-mark`, `--priority-mark-pad` | Highlighter behind summary priority phrases (`none` = weight only) |
| `--decor-top`                           | Extra room above the dashboard and Settings for decoration along the top edge (Christmas's garland: 14px, HUD's day tape: 26px) |
| `--page-texture`                        | Image or gradient over `--page-bg` on `body` (Christmas's bulbs) |
| `--ambient-motion`                      | `animation-play-state` for decorative loops (Christmas's snow): `paused` under `data-lite` and `prefers-reduced-motion` |
| `--photo-scrim`, `--photo-scrim-narrow`, `--photo-text-shadow` | Photo themes: shade over the photo (wide / under 48rem) and text shadow |

### Frame constraints

The wall frame is Chrome 106 (Android 8.1 WebView):

- No `color-mix()`, `oklch()` or relative colours. For an alpha variant use
  `rgba(var(--something-rgb), 0.4)` over an `r, g, b` triplet token.
- Backdrop blur only through `--glass-blur` / `--scrim-blur`
  (`backdrop-filter: var(--glass-blur)`). They are `none` under
  `:root[data-lite]` (the frame by default; performance mode, see
  `docs/kiosk.md`), so it keeps the plain tint. A theme can set
  them to `none` too.
- Hex with alpha (`#rrggbbaa`) is fine; Lightning CSS emits it.
- Prefer a theme without the sky if it doesn't need it: it saves the GPU.
- A `url()` can't go in a custom property (Lightning CSS can't tell what
  it's relative to and fails the build). Set it on the real property, as
  `linen.css` does for `body`. Textures are pre-rendered tiles, not SVG
  filters, so they cost nothing per frame.
- Decorative animation (Christmas's snow) moves by `transform` only, so
  the compositor scrolls a layer it already has and nothing repaints, and
  takes its `animation-play-state` from `--ambient-motion`. That is
  `paused` under `data-lite` (the frame by default), so the frame keeps
  the still picture and does no per-frame work.

### Christmas

Pieces beyond tokens, all only while the theme is on:

| Piece | Where |
| ----- | ----- |
| Garland with twinkling bulbs, snowdrift (dashboard only, so Settings' bottom stays readable) | `christmas/Decor.vue` (part `decor`); tiles `app/assets/textures/garland*.svg`, `snowdrift.svg` |
| "3 sleeps till Christmas" (then New Year, then next Christmas) | `christmas/Countdown.vue`, worded by `christmasCountdown()` (`app/utils/christmas.ts`) |
| Weekday: the countdown beside an advent calendar, the summary as an airmail letter, news | `christmas/Morning.vue` (part `main.weekday`), `christmas/Calendar.vue`, `christmas/Door.vue` |
| Weekday evening: gift tags, and the next four doors with what's on each day | `christmas/Evening.vue` (part `main.weekdayEvening`), `christmas/DoorsLeft.vue` |
| Header in the other layouts | `christmas/Header.vue` (part `header`) |
| Cream paper (letter, tags): dark ink steps set again on the element | first rule after the tokens in `christmas.css` |
| Lights as baubles on strings, brighter with the light; off = clear glass; the TV a cranberry box | `.light-control` rules in `christmas.css` |
| Holly on the side panel's corner | `.action-items-sidebar::before` in `christmas.css` (`textures/holly.svg`) |
| Festive icons: star for lights, stars with the moon, a snowflake for snow | `THEME_DETAILS.christmas.icons`, applied by `AppIcon` |

Doors follow the date (`adventDay()`): days gone are open, today's shows the
next event, the rest are shut. Before December every door is shut, after
Christmas they're all open, and the evening's row of doors is left out.

The bulbs twinkle by fading two glow layers in turn (opacity only). Like
the snow they take `--ambient-motion`, so on the frame, in Fast mode and
under reduced motion they stay lit and still.

#### Snow

Two pre-rendered tiles, `app/assets/textures/snow-far.png` (384px, small
faint flakes) and `snow-near.png` (512px, fewer larger ones), sit on
`body::before` and `body::after` at `z-index: -1`: over body's background,
under everything in it, and never in the way of a tap
(`pointer-events: none`). Each layer starts one tile above the viewport
and falls exactly one tile per loop (40s and 22s), so the repeat is
seamless. Regenerate the tiles with any script that draws soft white
dots that wrap at the edges; they're small enough that Vite inlines the
far one.

### HUD

Four colours, all the household's to change (see
[Theme colours](#theme-colours)): text, active, lines and background. The
default is one orange on near-black. Everything in `hud.css` is one of the
four at some opacity.

Components are told apart by transparency first: flat translucent layers,
stronger when something is on or urgent (`--hud-layer`, `--hud-layer-on`,
`--hud-layer-alert`). Thin line work sits on top: hairline edges
(`--hud-hairline`), a few structural strokes (`--hud-line`: section
anchors, readout tops, side panel brackets, hour ticks) and one cut corner
on tiles. Keep lines to 1 or 2px and leave out textures; the first version
had more and was too busy. The one cut corner is on `.summary-context`.

Scale and density are what make it read as an instrument, more than colour:

- One very large thing, the clock. Everything else is small: the theme
  overrides Tailwind's `--text-*` scale to run 12 to 18px, and sizes in
  between are left out on purpose.
- Capitals with wide tracking on `body`. Fields, mail, articles and
  settings help text opt out, where case matters or there's prose to read.
- Data is label and value rows, in cells that share borders. Home panel
  tiles become full-width rows, with a light's brightness along the foot
  (`LightControl`'s `level` prop, exposed as `--level`). News is a log, a
  line a headline.
- One solid bar: the next event, within an hour of it.

Real-world colour stays (light swatches, sender logos, posters). Geist
Pixel (Square cut) is for large type and readouts; it's hard to read small,
so everything else is Geist Mono.

| Piece | Where |
| ----- | ----- |
| Day tape: midnight to midnight, layers for the hours gone and today's timed events, a line at now | `HudDecor.vue` (part `decor`) |
| Header, in place of `SummaryHeader`: clock (long press dims), date (long press picks a layout), weather now, next event, today's counts, lights, sun, wind | `HudHeader.vue` (part `header`) |
| Forecast table: each day's low to high as a bar on a shared scale | `HudForecast.vue` |

Every value is real data; don't add filler numbers. Nothing animates, so
the theme costs the frame no per-frame work. The tape is opaque and sits
above the page's scroll but under the side panel (`z-index: 4`). Its marks
depend on the local time zone, so they only render once mounted.
`--surface` is a layered `background` value here, not a plain colour.

### Ink

A newspaper front page. Newsreader throughout (self-hosted, loaded only
while the theme is on), with its own larger `--text-*` scale because the
face runs small. Hierarchy comes from type size, rules and column lines;
something on is a solid ink block with paper-coloured text.

| Piece | Where |
| ----- | ----- |
| Folio line and masthead: date, the day in a line, sunrise and sunset, greeting between the time and weather boxes | `ink/Header.vue` (part `header`) |
| Weekday front page: next event as the headline, the summary with a drop cap, the week's weather beside it, news under | `ink/FrontPage.vue` (part `main.weekday`), `ink/Forecast.vue` |
| The other layouts, news columns, devices as a printed list | `ink.css`, on the default components |

News shows eight headlines, two full rows on the frame, so the weekday page
doesn't need to scroll. Column lines are drawn in the gap to an item's left
and the first in each row is clipped by the parent, so columns can wrap at
any width.

### Bauhaus

One poster, edge to edge. `.dashboard` gets `--page-padding: 0` and
`--panel-gap: 0`, so every section is a block that fills its row, the side
panel is flush with the screen, and the settings button is the corner
block. Blocks are flat `--poster-red`, `--poster-yellow` and
`--poster-blue`, split by `--rule-line`. Labels are lowercase; events, news
and prose keep their case.

| Piece | Where |
| ----- | ----- |
| Top row: the time in a red block (blue in the evening layouts), the weather as a shape beside it | `bauhaus/Header.vue` (part `header`) |
| Weather cut from circles, half circles, bars and triangles, by OpenWeather condition id | `bauhaus/Shape.vue` |
| Weekday poster: header, date and summary, the week in shapes, news | `bauhaus/Poster.vue` (part `main.weekday`) |
| The other layouts, lights as discs filled by brightness (`--level`), night in black | `bauhaus.css`, on the default components |

The last block in the column has a yellow strip down its left for the
settings button (`:last-child` rules in `bauhaus.css`), so a new last
section should be added there.

### Night

A luminous clock face on near-black. Text is dim amber in light weights and
nothing but the dial is filled, so it doesn't light up a dark room.

| Piece | Where |
| ----- | ----- |
| Dial: hands, date window (long press picks a layout), and the next twelve hours' events as arcs on the rim, the soonest brightest | `night/Dial.vue` (part `nightClock` too, so the night layout keeps the same dial) |
| Dial plus the coming days in a line | `night/Header.vue` (part `header`) |
| Weekday: greeting, summary and what's left of today beside the dial | `night/Desk.vue` (part `main.weekday`) |
| The column grid, the other layouts, lights as lamps that glow by brightness | `night.css` |

`NightHeader` is `display: contents`: its dial and forecast are items of the
column's own grid (`night.css`), and each layout's first section is placed
beside the dial. A new lead section needs adding to that rule or it runs
full width below. The arcs depend on the local time zone, so they only
render once mounted.

### Paper

Things made of paper on a warm desk. Figtree stays the body font; anything
"handwritten" (sticky notes) is Shantell Sans through `--font-note`.

| Piece | Where |
| ----- | ----- |
| Landscape: hills, clouds and a sun or moon in flat layers, coloured by `useDaylight()` (`day`, `dusk`, `night`) | `paper/Scene.vue`, drawn by the header; `foot` stands it along the bottom in the night layout |
| Time and greeting over the landscape | `paper/Header.vue` (part `header`) |
| Weekday: tear-off calendar, summary on a ruled index card, next event on a sticky note, the week, then the news | `paper/Desk.vue` (part `main.weekday`) |
| Night: the time, with the hills behind | `paper/NightClock.vue` (part `nightClock`) |
| Cut-paper weather icons (their sun is yellow, not the landscape's coral) | `app/assets/icons/paper/weather/` ([Theme icons](#theme-icons)), sized up in `paper.css` |
| Taped notes, tilted posters, news clippings, lights as folded sticky notes | `paper.css` |

The scene is absolutely positioned at `z-index: -1` in the main column, so
`paper.css` makes the column a stacking context (`isolation`). Without it
the scene falls behind the page's own background. Shadows inside the scene
are the same shape drawn again a few pixels up, not blurs. The summary's
line height and the card's rules share `--line`.

### Linen

Embroidery on the woven texture (`textures/linen.png`). The default order
suits it, so the weekday `main` part only adds the thread. Large type is
Cormorant Garamond through `--font-display`; dashed lines are stitching.

| Piece | Where |
| ----- | ----- |
| Greeting, the coming days, and the hoop; smaller and without the days outside weekdays | `linen/Header.vue` (part `header`) |
| Weather now in a hoop, over a wreath | `linen/Hoop.vue` |
| Today from 6am to 10pm: sewn up to now (the needle), a flower per timed event, green once it's over | `linen/DayThread.vue`, in `linen/Morning.vue` (part `main.weekday`) |
| Patches, the woven TV label, lights as buttons in their thread colour while on | `linen.css` |

Thread colours are tokens (`--leaf`, `--clay`, `--dusk`, `--gold`…) shared by
the hoop, the thread and the buttons. The thread's positions depend on the
local time zone, so it only renders once mounted. Labels less than three
hours or so apart alternate above and below it.

### Reader popover

Article previews render in a sandboxed `srcdoc` iframe that can't see the
app's CSS. `readerColours()` (`utils/readerDocument.ts`) reads `--ink-rgb`,
`--link` and `--color-scheme` off `<html>` when the article opens and writes
them into the iframe's styles.

The iframe's `color-scheme` must match the app's. When the two differ,
Chrome paints an opaque canvas (white for a light iframe) behind the frame
instead of letting it stay transparent, so in a dark theme (Sky, Night,
Gallery) the light ink sat on white and articles looked blank.

## Theme colours

A theme can let the household change some of its colours, in Settings >
Appearance > Colours or over MCP (`themeColours`). HUD does; the others can
opt in.

| Piece | Where |
| ----- | ----- |
| Slots, presets, defaults, validation, inline style | `shared/utils/themeColours.ts` (`THEME_COLOURS`) |
| Saved per theme (`config` mount, key `theme-colours`) | `server/utils/themeConfig.ts` (`getThemeColours`, `setThemeColours`) |
| `GET /api/theme-colours`, `PUT` with `{ theme, colours: { slot: '#rrggbb' } }` | `server/api/theme-colours.*.ts` |
| Live update `{ kind: 'themeColours', colours }` | `/api/ha/stream`, `applyColours()` |
| `colours`, `colourStyle`, `setColours()` | `app/stores/theme.ts` |
| Picker | `app/components/settings/ThemeColours.vue` |

Each slot names one CSS token, written as `r, g, b` in the `style` of
`<html>` during SSR, so it beats the theme's block and doesn't flash. The
first preset is the default, and the only place default values live: don't
repeat them in the theme's CSS. A slot called `background` also sets
`--color-scheme`, so native inputs and the article reader follow a light one.

To give another theme its own colours, add an entry to `THEME_COLOURS`
with its slots and at least one preset, and build its CSS from those
tokens. Settings, MCP, storage and live sync pick it up.

## Theme parts

Tokens recolour the default dashboard. Where the default doesn't suit a
theme, the theme can supply parts of it as components, listed in
`THEME_PARTS` (`app/utils/themeParts.ts`). Never branch on the theme id in a
component; add a part instead.

| Part | Replaces | Used by |
| ---- | -------- | ------- |
| `decor` | Nothing: decoration around every page, Settings included | Christmas, HUD |
| `header` | `SummaryHeader`, in every layout but `night` | Bauhaus, Christmas, HUD, Ink, Linen, Night, Paper |
| `nightClock` | The time in the `night` layout | Night, Paper |
| `main` | The whole main column, header included, per layout | Bauhaus, Ink, Linen, Night and Paper (`weekday`), Christmas (`weekday`, `weekdayEvening`) |

- `<ThemePart name="…">` renders the current theme's part, or its slot (the
  default) when there isn't one. A theme that lists nothing is the standard
  dashboard, and `main` can cover some layouts and leave the rest.
- Every part gets the layout that's showing as a `layout` prop
  (`defineProps<ThemePartProps>()`, keys in `docs/layouts.md`). CSS can match
  it too: `<html data-layout="weekdayEvening">` sits beside `data-theme`.
- Parts are `Lazy` components, so they only load while their theme is on.
- `header` and `main` replace the long presses in the default: bind
  `useHeaderPress()`'s `timePress` to the time and `pickPress` to the
  greeting or date, and render `<LayoutPicker v-model:open="picking" />`.
- The headers' words and next event come from shared composables, so a
  theme only draws them: `useGreeting(() => props.layout)` (`greeting`,
  `counts`, `dayLine`), `useNextEvent()` (`next`, `countdown`, `soon`) and
  `useDateTime()` (`clock`, `meridiem`).
- On phones a chevron sits at the top right: pad a header's first line with
  `var(--chevron-space)` (0 everywhere else).
- Components only one theme uses live in `app/components/<theme>/`.
- To let themes replace something else, add its name to `ThemeParts` and wrap
  the default in `<ThemePart>`.

## Theme icons

Every icon on the page (header, side panel, lists, dialogs, Settings) is an
`<AppIcon>` named after a Solar icon. A theme can change what's drawn, and
components stay as they are. From least to most:

- **Swap** one Solar icon for another: `icons` in its `THEME_DETAILS` entry
  (Christmas: a star for lights). Both names must be in `SOLAR_ICONS`.
- **Draw some**: `app/assets/icons/<theme>/<icon>.svg`, named after the Solar
  icon it replaces (after any swap).
- **Use another collection** for all of them: an entry in `THEME_ICON_SETS`
  (`app/utils/themeIcons.ts`) mapping each Solar name to one in an Iconify
  package (`@iconify-json/<collection>`, added as a dependency). Drawings win
  over it, and between them they must cover every `SOLAR_ICONS` name.
- **Draw the weather with a component**: `weatherIcon` in `THEME_PARTS`. It
  gets `condition` and `pod`, and sizes itself in `em`.

Options of a `THEME_ICON_SETS` entry besides `collection`:

| Option | What it does |
| ------ | ------------ |
| `icons` | Solar name to collection name. Left out, the names are Solar's own |
| `styles` | The suffixes of the outline (`rest`), filled (`on`) and, if different, `plain` versions |
| `plain` | Icons that look the same when on: glyphs, and any without a usable filled version |
| `stitched` | Dashes the outlines like a running stitch (Solar's 1.5 strokes) |

| Theme | Icons |
| ----- | ----- |
| Sky, Gallery | Solar |
| Ink | Phosphor light, filled when on. Weather is engraved, in `icons/ink/weather/` |
| Paper | Phosphor bold, filled when on. Weather is cut paper, in `icons/paper/weather/` |
| Linen | Solar in running stitch, solid when on. Weather is embroidered, in `icons/linen/weather/` |
| Night | Tabler, filled when on where it has a filled version. Part cloud, by day and night, is drawn in `icons/night/` |
| Bauhaus | Material Symbols Sharp, filled when on. Weather is `BauhausShape` (`weatherIcon`), whose yellow turns red on yellow blocks (`--shape-yellow`) |
| Christmas | Phosphor duotone, filled when on, with plain outline glyphs |
| HUD | Pixelarticons, to go with Geist Pixel. Rain, storm, snow and part cloud, and the filled on states, are drawn in `icons/hud/` on the same 24 grid (2 units a pixel) |

**Weather only**: drawings in `app/assets/icons/<theme>/weather/` show only
in weather displays, so Paper's coloured `wind` isn't on a fan's tile. Those
are icons with `AppIcon`'s `weather` prop, which `<WeatherIcon :condition
:pod>` sets; always use it for conditions. The names are the ones
`conditionIcon()` (`useForecast.ts`) returns, plus `waterdrop`.

Rules for drawings:

- One that uses `currentColor` anywhere is a mask in the text colour, like
  Solar icons. Otherwise it's painted with its own colours, and the text
  colour no longer affects it.
- `<icon>.svg` covers the default and `bold` styles. Add `<icon>-bold.svg`
  for a different on state (lights, tabs).
- Use a square `viewBox`. An SVG in CSS can't read theme tokens, so colours
  are written out in the file.
- If weather drawings need more room than a line icon, set
  `--weather-icon-scale` in the theme's CSS; it multiplies every
  `<WeatherIcon>`'s size.

`modules/solarIconCss.ts` turns all of it into CSS at build time: one
stylesheet for Solar and one per theme with icons of its own, served from
`/theme-icons/` with a hash in the name. `app.vue` links only the current
theme's (`#build/theme-icon-sheets`), in the server's HTML, so the first
paint has it and a page never loads another theme's. A collection replaces
Solar's sheet; swaps and drawings alone sit on top of it. They aren't Vite
assets because Nuxt preloads those on every page.

Changing theme on an open page swaps the links; icons are blank for the
moment the new sheet takes to load. The build fails on a folder that isn't a
theme, a file or mapping that names no icon, or a collection that leaves one
out.

## Adding a theme

1. Add the id to `THEMES` in `shared/types/theme.ts`.
2. Add its entry to `THEME_DETAILS` in `app/utils/themes.ts` (label, hint,
   optional `font`).
3. Add its backdrop to `THEME_BACKDROPS` in `shared/types/theme.ts`.
4. Create `app/assets/css/themes/<id>.css` with a
   `:root[data-theme="<id>"] { … }` block overriding the tokens it changes.
   `nuxt.config.ts` loads `themes/<id>.css` for every id in `THEMES`.
5. Optional: its own icons ([Theme icons](#theme-icons)).
6. Check it in a production build (`pnpm build && pnpm start`): Settings,
   side panel (all four tabs, lights on and off), brightness slider and
   swatches, climate overlay, Settings > Home panel, link
   popover.

Home Assistant and the Settings picker pick the new id up automatically.

## Renamed ids

Ink was called Paper (id `paper`) until December 2026. The stored value
moved from key `theme` to `theme-id` at the same time: `getTheme()` reads
the old key once, maps `paper` to `ink` (`LEGACY_IDS`), saves it under the
new key and deletes the old one. The Home Assistant select's option changed
from `paper` to `ink` too, so automations that pick it need updating.

## Not done yet

- The sky's own colours (`defaultAnchors`, cloud ambient/light) aren't theme
  inputs. A future theme that keeps the sky but retints it would add those
  to `ThemeDetails`.
- Night is picked by hand. Switching to it automatically (sunset, presence)
  was left out on purpose for now.
