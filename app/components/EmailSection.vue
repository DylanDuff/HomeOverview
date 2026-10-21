<script setup lang="ts">
const { data: email, pending, error } = storeToRefs(useEmailStore())

const kept = computed(() => email.value?.actions.filter(a => a.action === 'KEEP') ?? [])

function senderName(sender: string): string {
  const match = sender.match(/^([^<]+)</)
  return match ? match[1].trim() : sender
}
</script>

<template>
  <div class="overview-pane_group">
    <div class="divider-label">
      <AppIcon name="letter" :size="13" />
      Inbox
    </div>

    <template v-if="pending">
      <div class="action-list">
        <div v-for="n in 3" :key="n" class="action-item action-item--skeleton" />
      </div>
    </template>

    <template v-else-if="error || !email">
      <p class="status-msg">Failed to load inbox.</p>
    </template>

    <template v-else>
      <ul v-if="kept.length" class="action-list">
        <li v-for="item in kept" :key="item.id" class="action-item">
          <span class="action-item__title">{{ item.title }}</span>
          <span class="action-item__sender">{{ senderName(item.sender) }}</span>
          <span class="action-item__desc">{{ item.desc }}</span>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.status-msg {
  font-size: var(--text-xs);
  opacity: 0.5;
}

.action-list {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  list-style: none;
  padding: 0;
  margin: 0;
}

.action-item {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.55rem 0.65rem;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.05);
  border-left: 2px solid rgba(255, 255, 255, 0.2);
}

.action-item--skeleton {
  height: 3.5rem;
  background: var(--white-trans-10);
  border-left: none;
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.action-item__title {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--white-trans-90);
  line-height: 1.3;
}

.action-item__sender {
  font-size: 0.7rem;
  color: var(--white-trans-40);
  line-height: 1.2;
}

.action-item__desc {
  font-size: var(--text-xs);
  color: var(--white-trans-60);
  line-height: 1.45;
  margin-top: 0.15rem;
}
</style>
