export const useAppStore = defineStore('app', () => {
  const bust = useState('cache-bust', () => 0)
  const refreshing = ref(false)

  function refreshAll() {
    if (refreshing.value) return
    refreshing.value = true
    bust.value++
    refreshing.value = false
  }

  return { bust, refreshing, refreshAll }
})
