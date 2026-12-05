# Side panel

The panel (`pages/index.vue`) sits off the right edge with a 1rem handle
strip showing, except on large screens (below). Its width per screen size is in [responsive.md](responsive.md).

## Opening and closing

The handle (`.panel-handle`) both taps and drags. `usePanelDrag(panel, panelOpen)`
returns the handlers bound with `v-on`, plus a `dragging` flag.

- **Tap** (or keyboard click): toggles `panelOpen`.
- **Drag**: past 6px of horizontal movement it becomes a drag. The panel
  follows the finger via an inline `translateX`, clamped between open (0)
  and closed. `.dashboard__panel--dragging` turns the transition off.
- **Release**: a flick faster than 0.3px/ms settles in its direction;
  otherwise the panel opens if it's more than halfway out. Pausing over
  100ms before letting go cancels the flick. The inline transform is then
  cleared with the transition back on, so it eases from the finger's
  position to the class's.
- The click that follows a drag is swallowed so it doesn't toggle again.

The closed offset is measured on each press from `offsetLeft`/`offsetWidth`
(transform-independent): panel width + gap to the screen edge − handle width.
So it follows `--panel-width` and `--page-padding` at every breakpoint.

The handle has `touch-action: none` so the page doesn't scroll or pan under a
drag, and captures the pointer so the drag continues off the strip.

In `resize` mode only the panel moves during a drag; the main column's
padding animates once it settles, as with a tap.

## Phones: the control shade

Under 48rem (and not on the frame, `data-frame`), the panel is a full-page
shade like iOS Control Center instead of a side sheet:

- Closed, it sits above the screen (`translateY(-100%)`, `position: fixed`).
  A chevron button (`.shade-chevron`) at the page's top right opens it: tap,
  or pull it down and the shade follows the finger.
- Open, it covers the page. The grabber (`.shade-grabber`) at its foot
  closes it: tap, or push it up.
- `usePanelDrag` takes an `axis()` callback, read on each press: `'y'` here
  (`phoneShade()` in `pages/index.vue`, the same condition as the CSS
  block), `'x'` for the side panel. Same threshold, flick and halfway rules.
- The side handle and the tap-outside backdrop are hidden; `panelMode`
  doesn't apply. The header gets right padding so the chevron never covers it.

## Tapping outside to close

While the panel covers the page (overlay mode, or any mode under 48rem
where it's a full-width sheet), `.panel-backdrop` sits over the page just
under the panel. A tap on it closes the panel and does nothing else: it
closes on `click`, not `pointerdown`, so the tap's click can't reach what
was underneath. It's hidden in resize mode from 48rem up (nothing is
covered) and when the panel is pinned. While it's up, the page behind
doesn't scroll.

## Pinned on large screens

At `>= 64rem`, on anything but the frame, the panel is pinned open beside
the content: no handle, no transform, and the main column always leaves
room for it (like resize mode, open). `panelOpen` and `panelMode` are
ignored there; the Settings reveal option only matters on the frame and
smaller screens.

The frame always counts as small, whatever its resolution:
`:root:not([data-frame])` gates the pinned rules. `data-frame` is set on
`<html>` by a head script before first paint (see [kiosk.md](kiosk.md)), so
this is CSS only and can't cause a hydration mismatch.

## Pages

The panel's content is a `SidePager`: swipeable pages with icon dots. The
pages are `SIDE_PAGE_KEYS` in `shared/utils/sidePages.ts` (default order),
labelled by `SIDE_PAGE_DETAILS` in `app/utils/sidePages.ts`. Each key has a
matching slot in `pages/index.vue`.

Each page scrolls vertically on its own and runs right up to the panel's
top edge: `.action-items-sidebar` has no top padding, and each page puts
`--panel-inset-top` (1rem, plus the status bar inset on the phone shade)
back as padding inside its scroll. Padding on the sidebar instead would clip
scrolled content a gap short of the edge.

Their order is household-wide, set in Settings > Panel pages
(`components/settings/PanelPages.vue`, up/down buttons like Home panel):

- Stored in the `config` mount (`server/utils/sidePageConfig.ts`) behind
  `GET/PUT /api/side-pages`. PUT takes `{ order: SidePageKey[] }`; both
  return `SidePages` (`{ order, unavailable }`).
- `completePageOrder()` normalises every order, saved or submitted:
  unknown and repeated keys are dropped and missing pages go on the end, so
  every page always shows and a page added later appears without a save.
- A save broadcasts `{ kind: 'pages', order, unavailable }`; the stream's snapshot sends
  it too, so a frame that slept catches up. `stores/sidePages.ts` is awaited
  in `app.vue`, so SSR renders the panel in order.
- The dashboard opens on the first page. If the order changes while it's
  open, `SidePager` jumps (no animation) so the page in view stays in view.

Pages: Home, Lists, Email, Calendar and Media (Seerr requests, then Sonarr /
Radarr: [seerr.md](seerr.md), [arr.md](arr.md)). The Media page replaced
Requests; `completePageOrder()` maps a saved `requests` key to `media`.
Row actions on Email and Seerr requests use a long press (`useLongPress`) that
opens a `ControlOverlay` menu.

### Integration pages (hidden until set up)

A page backed by an integration (Media needs Seerr, Sonarr or Radarr) isn't shown until
that integration is configured, rather than sitting there empty.

- `PAGE_REQUIREMENTS` in `server/utils/sidePageConfig.ts` maps a page key to
  an async check (e.g. "a Seerr config is saved"). Pages whose check fails
  are listed in `unavailable`.
- `stores/sidePages.ts` exposes `order` (every page) and `visibleOrder`
  (minus `unavailable`). The panel and its dots use `visibleOrder`; if the
  page in view disappears, the panel moves to the first page.
- Hidden pages keep their place in the saved order. Settings > Panel pages
  still lists them, subtitled "Hidden until X is set up" with a Set up
  button to the section named by `setup` in `SIDE_PAGE_DETAILS`.
- The integration's save and remove call `publishSidePages()`, so every
  dashboard shows or hides the page straight away.

To gate a new page: add its check to `PAGE_REQUIREMENTS`, `setup` to its
`SIDE_PAGE_DETAILS` entry, and call `publishSidePages()` wherever its
settings are saved or removed.

### Adding a page

Add its key to `SIDE_PAGE_KEYS`, its label and icon to `SIDE_PAGE_DETAILS`,
and a `<template #key>` slot in `pages/index.vue`. Saved orders pick it up
at the end.
