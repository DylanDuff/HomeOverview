<script setup lang="ts">
// Turns the TV (the panel's media player) on, shown while it's off. Once
// it's on, says what's playing instead.
const mediaPlayer = useMediaPlayerStore()
const { player, isOn, isAvailable } = storeToRefs(mediaPlayer)
const playing = computed(() => player.value?.title ?? player.value?.app ?? null)
</script>

<template>
  <template v-if="isAvailable">
    <LeadButton v-if="!isOn" icon="power" @click="mediaPlayer.togglePower()">Turn on the TV</LeadButton>
    <span v-else class="tv-button__playing">
      <AppIcon name="play" :size="14" />{{ playing ? `Playing ${playing}` : `${player?.name ?? 'The TV'} is on` }}
    </span>
  </template>
</template>

<style scoped>
.tv-button__playing {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: var(--text-sm);
  color: var(--ink-70);
}
</style>
