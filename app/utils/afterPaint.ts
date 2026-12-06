// Runs `task` once the next frame has been painted. Reading or scrolling
// layout there is cheap (layout is already clean), whereas doing it during
// a tap forces the browser to style and lay out the whole page early, on
// the tap's critical path. Use it for scroll fix-ups that don't need to be
// in the first frame. Docs: docs/performance.md.
export function afterPaint(task: () => void) {
  requestAnimationFrame(() => setTimeout(task))
}
