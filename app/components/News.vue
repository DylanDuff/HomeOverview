<script setup lang="ts">

interface RssItem {
  title: string;
  link: string;
  pubDate: string;
}

const FEEDS = [
  { url: "http://www.abc.net.au/news/feed/51120/rss.xml", label: "ABC News" },
  { url: "https://hnrss.org/frontpage", label: "Hacker News" },
  { url: "https://www.westernweekender.com.au/feed/", label: "The Western Weekender" },
];

interface FeedItem extends RssItem {
  source: string;
  timestamp: number;
}

function timeAgo(pubDate: string): string {
  if (!pubDate) return "";
  const ms = Date.now() - new Date(pubDate).getTime();
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const { data: items, status } = await useAsyncData("news-feeds", async () => {
  const results = await Promise.allSettled(
    FEEDS.map((feed) =>
      $fetch<RssItem[]>("/api/rss", { query: { url: feed.url } }).then((items) =>
        items.map(
          (item) =>
            ({
              ...item,
              source: feed.label,
              timestamp: item.pubDate ? new Date(item.pubDate).getTime() : 0,
            }) satisfies FeedItem,
        ),
      ),
    ),
  );

  return results
    .filter((r): r is PromiseFulfilledResult<FeedItem[]> => r.status === "fulfilled")
    .flatMap((r) => r.value)
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 25);
});
</script>

<template>
  <div class="overview-pane_group">
    <div class="divider-label">
      <AppIcon name="feed" :size="13" />
      News
    </div>

    <div v-if="status === 'pending'" class="news-list">
      <div v-for="n in 4" :key="n" class="news-item news-item--skeleton" />
    </div>

    <ul v-else-if="items?.length" class="news-list">
      <li v-for="item in items" :key="item.link" class="news-item">
        <a :href="item.link" target="_blank" rel="noopener noreferrer" class="news-item__title">
          {{ item.title }}
        </a>
        <span class="news-item__meta"
          >{{ item.source
          }}<template v-if="item.pubDate"> · {{ timeAgo(item.pubDate) }}</template></span
        >
      </li>
    </ul>

    <p v-else class="text-xs opacity-50">No items to display.</p>
  </div>
</template>

<style scoped>
.news-list {
  display: flex;
  flex-direction: row;
  gap: 0.5rem;

  overflow-x: auto;
  scroll-snap-type: x proximity;
  -webkit-overflow-scrolling: touch;
  mask-image: linear-gradient(to right, black 0%, black 85%, transparent 100%);
}

.news-item {
  display: flex;
  flex: 0 0 auto;
  scroll-snap-align: start;
  max-width: 200px;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.5rem;
}

.news-item--skeleton {
  height: 2.4rem;
  border-radius: var(--radius-sm);
  background: var(--white-trans-10);
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.4;
  }
}

.news-item__title {
  font-size: var(--text-sm);
  color: var(--white-trans-90);
  line-height: 1.35;
  text-decoration: none;
  transition: color 0.15s;

  &:hover {
    color: white;
  }
}

.news-item__meta {
  margin-top: auto;
  font-size: var(--text-xs);
  color: var(--white-trans-50);
  letter-spacing: 0.3px;
}

.news-list::-webkit-scrollbar {
  height: 6px;
}

.news-list::-webkit-scrollbar-track {
  background: transparent;
}

.news-list::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 999px;
}

.news-list::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 0, 0, 0.35);
}

.news-list {
  scroll-padding-left: 1rem;
  scroll-behavior: smooth;
}
</style>
