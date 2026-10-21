<script setup lang="ts">
import type { SidePanelTab } from "~/components/SidePanelTabs.vue";

const appStore = useAppStore()
const { refreshing } = storeToRefs(appStore)
const { refreshAll } = appStore

type SidePanelKey = "lists" | "email" | "home"

const tabs: SidePanelTab<SidePanelKey>[] = [
  { key: "home", label: "Home", icon: "home-2" },
  { key: "lists", label: "Lists", icon: "checklist-minimalistic" },
  { key: "email", label: "Email", icon: "letter" },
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
      <div class="flex flex-col gap-3 min-h-0">
        <SidePanelTabs v-model="activePanel" :tabs="tabs" />
        <div class="action-items-sidebar">
          <Transition name="side-panel" mode="out-in">
            <div :key="activePanel" class="sidebar-content">
              <TodoLists v-if="activePanel === 'lists'" />
              <EmailSection v-else-if="activePanel === 'email'" />
              <ControlGroup v-else />
            </div>
          </Transition>
        </div>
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

<style scoped>
.side-panel-enter-active,
.side-panel-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.side-panel-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.side-panel-leave-to {
  opacity: 0;
}
</style>
