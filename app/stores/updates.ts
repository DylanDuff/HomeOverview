export const useUpdatesStore = defineStore('updates', () => {
  const app = useAppStore()
  const { data, status, error } = useFetch(() => `/api/updates?_v=${app.bust}`)

  return {
    data,
    pending: computed(() => status.value === 'pending'),
    error,
  }
})
