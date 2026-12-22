<script setup lang="ts">
const updatesStore = useUpdatesStore()
const { data, pending, error } = storeToRefs(updatesStore)

// When an agent last published. Client-only: the server's time zone may
// differ from the frame's, and a mismatch would stick after hydration.
const updatedAt = computed(() => (data.value?.generatedAt ? `Updated ${shortTime(new Date(data.value.generatedAt))}` : ''))
</script>

<template>
  <div class="overview-pane_group">
    <div class="divider-label">
      <AppIcon name="document-text" :size="13" />
      <span class="updates__title">Latest Updates</span>
      <ClientOnly>
        <span v-if="updatedAt" class="updated-at">{{ updatedAt }}</span>
      </ClientOnly>
      <!-- Dummy-data scenario switcher; shown only while no agent summary is published -->
      <PillButton
        v-if="data?.scenario"
        class="scenario-switch"
        title="Next dummy summary scenario"
        @click="updatesStore.nextScenario()"
      >
        {{ data.scenario }}
        <AppIcon name="alt-arrow-right" :size="12" />
      </PillButton>
    </div>
    <!-- Keep the previous summary up while a new scenario loads -->
    <p v-if="pending && !data">Loading…</p>
    <p v-else-if="error || !data">Failed to load updates.</p>
    <SummaryParagraph v-else :summary="data" />
  </div>
</template>

<style scoped>
.updated-at,
.scenario-switch {
  margin-left: auto;
}

.updated-at {
  letter-spacing: 0;
  text-transform: none;
  color: var(--ink-60);
}
</style>
