<script setup lang="ts">
import type { SidePageKey } from '#shared/utils/sidePages'

// Settings page section: the order of the side panel's pages. Shared by the
// household (stores/sidePages.ts); each move saves at once and open
// dashboards reorder over the live stream.
const sidePages = useSidePagesStore()
const { order, unavailable } = storeToRefs(sidePages)

// Integration pages hidden until set up keep their place here, with a way
// to the section that sets them up
function hiddenHint(key: SidePageKey): string | undefined {
  const setup = SIDE_PAGE_DETAILS[key].setup
  return unavailable.value.includes(key) && setup ? `Hidden until ${setup.label} is set up` : undefined
}

const saving = ref(false)
const error = ref<string | null>(null)

async function save(next: SidePageKey[]) {
  saving.value = true
  error.value = null
  try {
    await sidePages.save(next)
  }
  catch (failure) {
    error.value = (failure as { data?: { message?: string } }).data?.message ?? 'Couldn\'t save the page order.'
  }
  finally {
    saving.value = false
  }
}

function move(index: number, offset: -1 | 1) {
  save(moveItem(order.value, index, offset))
}
</script>

<template>
  <SettingsGroup title="Page order" description="Shared by every screen in the house. The panel opens on the first page shown.">
    <TransitionGroup tag="ul" name="panel-pages" class="panel-pages__list">
      <SettingsItem
        v-for="(key, index) in order"
        :key="key"
        :icon="SIDE_PAGE_DETAILS[key].icon"
        :title="SIDE_PAGE_DETAILS[key].label"
        :subtitle="hiddenHint(key)"
      >
        <SettingsButton v-if="hiddenHint(key)" @click="navigateTo(`/settings/${SIDE_PAGE_DETAILS[key].setup!.section}`, { replace: true })">Set up</SettingsButton>
        <SettingsIconButton icon="alt-arrow-up" :label="`Move ${SIDE_PAGE_DETAILS[key].label} up`" :disabled="saving || index === 0" @click="move(index, -1)" />
        <SettingsIconButton icon="alt-arrow-down" :label="`Move ${SIDE_PAGE_DETAILS[key].label} down`" :disabled="saving || index === order.length - 1" @click="move(index, 1)" />
      </SettingsItem>
    </TransitionGroup>
  </SettingsGroup>
  <p v-if="error" class="panel-pages__error">{{ error }}</p>
</template>

<style scoped>
.panel-pages__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Rows slide to their new place, a transform only so it stays cheap on the frame */
.panel-pages-move {
  transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.panel-pages__error {
  font-size: var(--text-sm);
  color: var(--danger);
}
</style>
