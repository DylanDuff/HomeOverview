<script setup lang="ts">
import type { SidePage } from "~/components/SidePager.vue";

const appStore = useAppStore()
const { refreshing } = storeToRefs(appStore)
const { refreshAll } = appStore

type SidePanelKey = "home" | "calendar" | "lists" | "email"

const pages: SidePage<SidePanelKey>[] = [
  { key: "home", label: "Home", icon: "home-2" },
  { key: "lists", label: "Lists", icon: "checklist-minimalistic" },
  { key: "email", label: "Email", icon: "letter" },
  { key: "calendar", label: "Calendar", icon: "calendar" },
]

const activePanel = ref<SidePanelKey>("home")
</script>

<template>
  <main class="container p-6">
    <!-- minmax(0,1fr) row: the grid stays screen-height instead of growing to
         fit the tallest column; columns scroll internally instead -->
    <section class="grid grid-cols-[3fr_1fr] grid-rows-[minmax(0,1fr)] gap-6 h-full">
      <div class="overview-pane min-w-0 gap-10">
        <SummaryHeader />
        <LatestUpdates />
        <WeatherSection />
        <News />
      </div>
      <div class="action-items-sidebar">
        <SidePager v-model="activePanel" :pages="pages">
          <template #home><ControlGroup /></template>
          <template #lists><TodoLists /></template>
          <template #email><EmailSection /></template>
          <template #calendar><CalendarAgenda /></template>
        </SidePager>
      </div>
    </section>
    <button
      class="refresh-btn"
      :class="{ spinning: refreshing }"
      :disabled="refreshing"
      title="Refresh all data"
      @click="refreshAll"
    >
      <AppIcon name="refresh" :size="16" />
    </button>
  </main>
</template>

