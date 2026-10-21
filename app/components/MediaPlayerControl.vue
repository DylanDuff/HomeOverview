<script setup lang="ts">
const mediaStore = useMediaPlayerStore()
const { player, displayState } = storeToRefs(mediaStore)
const { playPause, next, previous, volumeUp, volumeDown } = mediaStore

const isActive = computed(() => player.value?.state === 'playing' || player.value?.state === 'paused')
</script>

<template>
  <div class="control-item-complex media-player">
    <template v-if="!player">
      <div class="media-player__skeleton" />
    </template>

    <template v-else-if="!isActive">
      <div class="media-player__idle">
        <AppIcon name="tv" :size="30" class="media-player__idle-icon" />
        <span class="media-player__idle-label">{{ player.name }} · {{ player.state }}</span>
      </div>
    </template>

    <template v-else>
      <div class="media-player__info">
        <span class="media-player__title">{{ player.title ?? player.name }}</span>
        <span v-if="player.artist" class="media-player__artist">{{ player.artist }}</span>
      </div>

      <div class="media-player__controls">
        <div class="media-player__playback">
          <button class="ctrl-btn" @click="previous">
            <AppIcon name="skip-previous" :size="16" />
          </button>
          <button class="ctrl-btn ctrl-btn--primary" @click="playPause">
            <AppIcon v-if="displayState === 'playing'" name="pause" :size="16" />
            <AppIcon v-else name="play" :size="16" />
          </button>
          <button class="ctrl-btn" @click="next">
            <AppIcon name="skip-next" :size="16" />
          </button>
        </div>

        <div class="media-player__volume">
          <button class="ctrl-btn" @click="volumeDown">
            <AppIcon name="volume-small" :size="14" />
          </button>
          <div class="media-player__vol-track">
            <div class="media-player__vol-fill" :style="{ width: `${(player.volume ?? 0) * 100}%` }" />
          </div>
          <button class="ctrl-btn" @click="volumeUp">
            <AppIcon name="volume-loud" :size="14" />
          </button>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.media-player {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 0.75rem;
  gap: 0.5rem;
}

.media-player__idle {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  height: 100%;
}

.media-player__idle-icon {
  color: var(--white-trans-30);
}

.media-player__idle-label {
  font-size: var(--text-base);
  color: var(--white-trans-30);
  text-transform: capitalize;
}

.media-player__info {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.media-player__title {
  font-size: var(--text-xs);
  color: var(--white-trans-90);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.media-player__artist {
  font-size: var(--text-xs);
  color: var(--white-trans-50);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.media-player__controls {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.media-player__playback,
.media-player__volume {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.ctrl-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  padding: 0.2rem;
  border-radius: var(--radius-sm);
  color: var(--white-trans-60);
  cursor: pointer;
  transition: color 0.15s;

  &:hover {
    color: white;
  }
}

.ctrl-btn--primary {
  color: var(--white-trans-90);
}

.media-player__vol-track {
  flex: 1;
  height: 3px;
  border-radius: 999px;
  background: var(--white-trans-20);
  overflow: hidden;
}

.media-player__vol-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--white-trans-60);
  transition: width 0.2s;
}

.media-player__skeleton {
  width: 100%;
  height: 100%;
  border-radius: var(--radius-xl);
  background: var(--white-trans-10);
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
</style>
