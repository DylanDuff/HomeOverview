// The long presses every header carries, whichever theme draws it: hold the
// time to dim the screen, hold the greeting (or date) to pick a layout.
// Bind each with v-on and render <LayoutPicker v-model:open="picking" />.
export function useHeaderPress() {
  const { dim } = useScreenDim()
  const picking = ref(false)
  return {
    timePress: useLongPress({ onTap: () => {}, onLongPress: dim }),
    pickPress: useLongPress({ onTap: () => {}, onLongPress: () => { picking.value = true } }),
    picking,
  }
}
