<script setup lang="ts">
import { parseSummary } from '~/composables/useSummaryParser'

const updatesStore = useUpdatesStore()
const { data, pending, error } = storeToRefs(updatesStore)

// One segment list per paragraph (highlights layout: a paragraph per topic)
const paragraphs = computed(() =>
  data.value?.layout === 'highlights' ? data.value.paragraphs.map(paragraph => parseSummary(paragraph)) : [],
)
</script>

<template>
  <div class="overview-pane_group">
    <div class="divider-label">
      <AppIcon name="document-text" :size="13" />
      Latest Updates
      <!-- Dummy-data scenario switcher; remove once an agent supplies the summary -->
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
    <SummaryList v-else-if="data.layout === 'list'" :lead="data.lead" :items="data.items" />
    <!-- Highlights: inline emphasis; only items the author marked important become chips -->
    <div v-else class="summary-paragraphs">
      <p v-for="(segments, p) in paragraphs" :key="p" class="summary-text">
        <template v-for="(seg, i) in segments" :key="i">
          <template v-if="seg.type === 'text'">{{ seg.content }}</template>
          <SummaryChip v-else-if="seg.important" :segment="seg" />
          <SummaryHighlight v-else :segment="seg" />
        </template>
      </p>
    </div>
  </div>
</template>

<style scoped>
.scenario-switch {
  margin-left: auto;
}

.summary-paragraphs {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
</style>
