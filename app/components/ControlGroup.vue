<script setup lang="ts">
const lightsStore = useLightsStore()
const { lights } = storeToRefs(lightsStore)
const { effectiveState, toggle } = lightsStore
</script>

<template>
  <div class="grid grid-cols-2 gap-3">
    <MediaPlayerControl />
    <template v-if="!lights">
      <div v-for="n in 4" :key="n" class="control-item-simple control-skeleton" />
    </template>
    <template v-else>
      <LightControl
        v-for="light in lights"
        :key="light.entityId"
        :name="light.name"
        icon="lightbulb"
        :active="effectiveState(light)"
        :action="() => toggle(light)"
      />
    </template>
  </div>
</template>

<style scoped>
.control-skeleton {
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
</style>
