<script setup lang="ts">
// TV card. The Android TV Remote integration can't report what's playing
// (or even playing vs paused), so the card shows the foreground app and
// what it can reliably control: power, volume steps and mute.
const mediaStore = useMediaPlayerStore()
const { player, isOn, isMuted, isAvailable } = storeToRefs(mediaStore)
const { togglePower, toggleMute, volumeUp, volumeDown } = mediaStore

const volumePercent = computed(() => Math.round((player.value?.volume ?? 0) * 100))

// Heading is the open app when known, else the TV's name. The sub line
// carries the TV's name (if not already the heading) and the volume.
const heading = computed(() => player.value?.title ?? player.value?.app ?? player.value?.name ?? '')
const subline = computed(() => [
  heading.value === player.value?.name ? 'On' : player.value?.name,
  isMuted.value ? 'Muted' : `${volumePercent.value}%`,
].join(' · '))
</script>

<template>
  <div class="control-item-complex media-player" :class="{ 'media-player--on': isOn }">
    <div v-if="!player" class="media-player__skeleton" />

    <!-- Off / unavailable: the whole tile is the power button -->
    <button v-else-if="!isOn" class="media-player__off" :disabled="!isAvailable" @click="togglePower">
      <AppIcon name="tv" :size="34" class="media-player__off-icon" />
      <span class="media-player__off-text">
        <span class="media-player__name">{{ player.name }}</span>
        <span class="media-player__sub">{{ isAvailable ? 'Off · tap to turn on' : 'Unavailable' }}</span>
      </span>
    </button>

    <template v-else>
      <div class="media-player__header">
        <AppIcon name="tv" :size="30" bold class="media-player__icon" />
        <span class="media-player__heading">
          <span class="media-player__name">{{ heading }}</span>
          <span class="media-player__sub">{{ subline }}</span>
        </span>
        <button class="media-player__btn" aria-label="Turn off" @click="togglePower">
          <AppIcon name="power" :size="22" />
        </button>
      </div>

      <div class="media-player__volume">
        <button
          class="media-player__btn"
          :class="{ 'media-player__btn--active': isMuted }"
          :aria-label="isMuted ? 'Unmute' : 'Mute'"
          @click="toggleMute"
        >
          <AppIcon :name="isMuted ? 'volume-cross' : 'volume-loud'" :size="20" />
        </button>
        <button class="media-player__btn" aria-label="Volume down" @click="volumeDown">
          <AppIcon name="minus" :size="20" />
        </button>
        <div class="media-player__track" :class="{ 'media-player__track--muted': isMuted }">
          <div class="media-player__fill" :style="{ width: `${volumePercent}%` }" />
        </div>
        <button class="media-player__btn" aria-label="Volume up" @click="volumeUp">
          <AppIcon name="add" :size="20" />
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.media-player {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.9rem;
  transition: background 0.2s;
}

.media-player--on {
  background: rgba(var(--media-rgb), 0.12);
  border-color: rgba(var(--media-rgb), 0.15);
}

.media-player__off {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  height: 100%;
  padding: 0;
  border: none;
  background: none;
  text-align: left;
  cursor: pointer;

  &:disabled {
    cursor: default;
    opacity: 0.5;
  }
}

.media-player__off-icon {
  color: var(--ink-40);
}

.media-player__off-text,
.media-player__heading {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.media-player__header {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.media-player__heading {
  flex: 1;
}

.media-player__icon {
  color: rgb(var(--media-rgb));
}

.media-player__name {
  font-size: var(--text-base);
  color: var(--ink-90);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.media-player__sub {
  font-size: var(--text-sm);
  color: var(--ink-50);
  font-variant-numeric: tabular-nums;
}

.media-player__volume {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

/* 2.5rem round buttons: comfortable touch targets that leave room for the bar */
.media-player__btn {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border: none;
  border-radius: var(--radius-round);
  background: var(--ink-10);
  color: var(--ink-80);
  cursor: pointer;
  transition: background 0.15s, transform 0.1s;

  &:active {
    transform: scale(0.92);
    background: var(--ink-20);
  }
}

.media-player__btn--active {
  background: rgba(var(--danger-rgb), 0.25);
  color: var(--danger);
}

.media-player__track {
  flex: 1;
  min-width: 0;
  height: 6px;
  margin: 0 0.25rem;
  border-radius: var(--radius-pill);
  background: var(--ink-20);
  overflow: hidden;
  transition: opacity 0.2s;
}

.media-player__track--muted {
  opacity: 0.4;
}

.media-player__fill {
  height: 100%;
  border-radius: var(--radius-pill);
  background: rgb(var(--media-rgb));
  transition: width 0.2s;
}

.media-player__skeleton {
  width: 100%;
  height: 100%;
  border-radius: var(--radius-xl);
  background: var(--ink-10);
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
</style>
