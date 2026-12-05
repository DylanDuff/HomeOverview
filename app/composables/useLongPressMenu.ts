import type { Ref } from 'vue'

// Long press a list row to open its menu. `press(key)` gives the row's
// handlers (bind with v-on); `openKey` is the row whose menu is open. Keep
// the menu keyed, not holding the item, so it closes when the item leaves
// the list (a live update, another screen). One handler set per key is
// kept across re-renders: a live update or the clock ticking mid-press
// mustn't lose the press.
export function useLongPressMenu<K>(onTap: (key: K) => void = () => {}) {
  const openKey = ref(null) as Ref<K | null>
  const presses = new Map<K, ReturnType<typeof useLongPress>>()

  function press(key: K) {
    let handlers = presses.get(key)
    if (!handlers) {
      handlers = useLongPress({ onTap: () => onTap(key), onLongPress: () => { openKey.value = key } })
      presses.set(key, handlers)
    }
    return handlers
  }

  return { openKey, press }
}
