# Responsive layout

The dashboard is built for the wall frame but also works on phones and
tablets. Two kinds of breakpoint are used, on purpose:

## Viewport breakpoints (`@media`)

For things sized against the screen itself.

| Width            | Side panel (`pages/index.vue`)                               |
| ---------------- | ------------------------------------------------------------ |
| `< 48rem`        | Full-page control shade, pulled down from a chevron at the top right (not on the frame). `--page-padding` drops to 1rem. See [side-panel.md](side-panel.md). |
| `48rem – 64rem`  | Quarter width, but never under 18rem.                        |
| `>= 64rem`       | Quarter width. Pinned open with no handle, except on the frame (`data-frame`), which keeps tap and drag. See [side-panel.md](side-panel.md). |

Resize mode only narrows the main column from `48rem` up; below that there
is no room beside the panel.

`LinkPopover` fills the whole screen under `48rem` (no inset card).

## Container breakpoints (`@container`)

`.dashboard__main` is an `inline-size` query container, so its children
respond to the column's width rather than the viewport. The column narrows
on phones and also in resize mode with the panel open (e.g. a tablet).

- `SummaryHeader` uses Tailwind's `@3xl:` variant (48rem): below it the
  weather stacks under the greeting and the type steps down.
- `WeatherGlance` matches with `@container (width < 48rem)`: a compact
  glance (conditions on one row, slim forecast row with smaller icons, quiet
  rain chance, no hairlines). Icon sizes there override AppIcon's inline
  `font-size`, hence `!important`.
- `SummaryParagraph` steps the summary down to `--text-lg` with the same
  `@container` query. Its priority phrases are `<span role="button">`, not
  `<button>`: browsers lay a button out as inline-block (centred, no
  wrapping), which pushed long phrases onto lines of their own.
- On phones the main column's section gap drops to 1.75rem and the
  greeting to 1.75rem type, so the summary starts above the fold.

Keep the two at the same breakpoint. Chrome 106 (the frame) supports size
container queries (105+).

`container-type` adds layout containment, which makes `.dashboard__main`
the containing block for `position: fixed` descendants. Full-screen
overlays must live outside it (they do today: `LinkPopover`,
`SettingsSheet` in `app.vue`, `ControlOverlay` in the panel).

## Links off the frame

On the frame, `LinkPopover` offers a QR code to open the page on a phone.
Without the kiosk bridge (`useKiosk().available` is false, e.g. on a phone)
that button is replaced by an "Open in browser" link (`data-no-popover`,
new tab), and the fallback mode says to open it in the browser.

## Text selection and long presses

Long presses (dim on the time, email / reminder / Seerr menus, light tiles)
must not select text or open the iOS callout. One rule in `main.css` on
`html` does it for the whole app: `user-select: none`,
`-webkit-touch-callout: none`, `-webkit-tap-highlight-color: transparent`.
Both selection properties inherit, so components don't repeat them.
`input`, `textarea` and `[contenteditable]` opt back in with
`user-select: text`. The reader iframe (`utils/readerDocument.ts`) is a
separate document, so it carries its own copy.

iOS WebKit only honours `-webkit-user-select`. Lightning CSS drops vendor
prefixes its targets don't need, so `nuxt.config.ts` targets iOS Safari
(`IOS_SAFARI_VERSION`) alongside the frame's Chrome in both places it reads
targets:

- `vite.css.lightningcss.targets` (SFC styles, dev and build)
- `vite.build.cssTarget` (the production CSS minifier, which ignores the
  above and otherwise falls back to `build.target`, Chrome only)

With Chrome alone the build ships `user-select: none` without the prefix and
iOS selects text again (it also lost `-webkit-backdrop-filter`). To check a
build: `grep -o 'webkit-user-select' .output/public/_nuxt/entry*.css`.
