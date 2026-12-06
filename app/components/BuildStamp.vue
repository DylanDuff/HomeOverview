<script setup lang="ts">
// Small build identifier in the corner of Settings: the commit and when it
// was built, so a screen can be checked against the latest deploy. The
// server's build comes from runtime config (the payload); the page's own is
// baked into its bundle. When they differ, the screen is running an old
// page: it says so, and a reload fixes it. Rendered after mount only, so
// the time is in the screen's own time zone and hydration can't mismatch.
const { build } = useRuntimeConfig().public as { build: { commit: string, builtAt: string } }
const page = ref<string | null>(null)
onMounted(() => { page.value = __PAGE_BUILD__ })

const stale = computed(() => page.value !== null && page.value !== build.commit)
const built = computed(() => {
  const date = new Date(build.builtAt)
  return `${date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}, ${shortTime(date)}`
})
</script>

<template>
  <p v-if="page" class="build-stamp" :class="{ 'build-stamp--stale': stale }">
    <template v-if="stale">Page {{ page }} is older than server {{ build.commit }}: reload</template>
    <template v-else>Build {{ build.commit }} · {{ built }}</template>
  </p>
</template>

<style scoped>
.build-stamp {
  position: fixed;
  right: 0.75rem;
  bottom: 0.5rem;
  margin: 0;
  font-size: 0.7rem;
  font-variant-numeric: tabular-nums;
  color: var(--ink-40);
  pointer-events: none;
}

.build-stamp--stale {
  color: var(--danger);
}
</style>
