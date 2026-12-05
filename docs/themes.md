# Themes

The dashboard's colours all come from CSS custom properties ("tokens"). A
theme is a block that overrides some of them, plus a little metadata in JS.
The theme is **household-wide**: one setting on the server, shared by every
screen, changed from Settings or from Home Assistant (MQTT).

| Id        | Label | Look                                                        |
| --------- | ----- | ----------------------------------------------------------- |
| `default` | Sky   | White ink over the live WebGL sky                           |
| `ink`     | Ink   | Charcoal ink on warm off-white, soft grey rules, near-square corners, no sky, shadows or colour |

## Where things live

| Piece                                   | File                                   |
| --------------------------------------- | -------------------------------------- |
| Theme ids, `ThemeId`, `isThemeId()`     | `shared/types/theme.ts`                |
| Label, hint, `sky` flag per theme       | `app/utils/themes.ts` (`THEME_DETAILS`) |
| Default tokens                          | `app/assets/css/main.css` (`:root`)    |
| Theme overrides                         | `app/assets/css/themes/<id>.css`       |
| Stored value (Nitro `config` mount, key `theme-id`) | `server/utils/themeConfig.ts` |
| HTTP API                                | `server/api/theme.get.ts`, `theme.put.ts` |
| Client state                            | `app/stores/theme.ts` (`useThemeStore`) |
| Applies `data-theme`, hides the sky     | `app/app.vue`                          |
| Picker                                  | `app/components/settings/Appearance.vue` |

## How a theme is applied

1. `useThemeStore()` fetches `GET /api/theme` during SSR (awaited in
   `app.vue`), so the first paint already has the right theme. No flash.
2. `app.vue` sets `<html data-theme="<id>">` with `useHead`. Theme CSS
   matches `:root[data-theme="<id>"]`, the same element as `:root`, so
   tokens built from other tokens (the `--ink-N` scale) resolve with the
   theme's values.
3. When `THEME_DETAILS[id].sky` is false, `SceneBackground` is not rendered:
   no canvas, no WebGL context, no render loop. `body` shows `--page-bg`.
4. Changes reach every open dashboard as a live update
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
| `--color-scheme`                        | `dark` / `light`, for native inputs                    |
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

### Frame constraints

The wall frame is Chrome 106 (Android 8.1 WebView):

- No `color-mix()`, `oklch()` or relative colours. For an alpha variant use
  `rgba(var(--something-rgb), 0.4)` over an `r, g, b` triplet token.
- Backdrop blur only through `--glass-blur` / `--scrim-blur`
  (`backdrop-filter: var(--glass-blur)`). They are `none` under
  `:root[data-frame]`, so the frame keeps the plain tint. A theme can set
  them to `none` too.
- Hex with alpha (`#rrggbbaa`) is fine; Lightning CSS emits it.
- Prefer a theme without the sky if it doesn't need it: it saves the GPU.

### Reader popover

Article previews render in a sandboxed `srcdoc` iframe that can't see the
app's CSS. `readerColours()` (`utils/readerDocument.ts`) reads `--ink-rgb`
and `--link` off `<html>` when the article opens and writes them into the
iframe's styles.

## Adding a theme

1. Add the id to `THEMES` in `shared/types/theme.ts`.
2. Add its entry to `THEME_DETAILS` in `app/utils/themes.ts` (label, hint,
   `sky`).
3. Create `app/assets/css/themes/<id>.css` with a
   `:root[data-theme="<id>"] { … }` block overriding the tokens it changes,
   and add the file to `css` in `nuxt.config.ts` after `main.css`.
4. Check it in a production build (`pnpm build && pnpm start`): Settings,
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
- Ink keeps Figtree. A serif or a heavier weight would be a token
  (`--font-body`) away.
