# Side panel

The panel (`pages/index.vue`) sits off the right edge with a 1rem handle
strip showing. Its width per screen size is in [responsive.md](responsive.md).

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
