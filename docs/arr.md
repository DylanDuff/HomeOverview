# Sonarr and Radarr

The side panel's **Media** page shows what [Sonarr](https://sonarr.tv) (TV)
and [Radarr](https://radarr.video) (movies) are doing: the download queue
with progress, what airs or releases in the coming week, and what was
imported lately. It's read-only. Seerr's pending requests sit at the top of
the same page ([seerr.md](seerr.md)), since they're the only thing to act on.

Each of Seerr, Sonarr and Radarr is optional. Every section (Requests,
Downloading, Coming up, Recently added) only shows while it has items, so a
server that isn't set up never shows one. A server that can't be read still
shows its error. When every section is empty and nothing failed, the page
shows one quiet line instead (`quiet` in `MediaPage.vue`). The page itself
is hidden until any server is set up
(`PAGE_REQUIREMENTS.media`, see
[side-panel.md](side-panel.md#integration-pages-hidden-until-set-up)).

## Setup

1. `NUXT_EMAIL_KEY` must be set on the server (see [email.md](email.md#setup));
   it seals these API keys too.
2. In Sonarr or Radarr: Settings > General > API Key, copy the key.
3. Settings > Media > Add Sonarr / Add Radarr: the address with its port
   (e.g. `http://192.168.1.20:8989` / `:7878`, plus any URL base) and the
   key. The server calls `GET /api/v3/system/status` before saving, so a
   wrong address or key shows up there, as does Radarr's address in the
   Sonarr slot (it checks `appName`).

LAN addresses are allowed.

## Security

- Keys are sealed with AES-256-GCM (`server/utils/secretBox.ts`) and stored
  in `.data/config/arr/sonarr` and `.data/config/arr/radarr`
  (`server/utils/arrConfig.ts`).
- `GET /api/arr/:service/config` returns `ArrConfigView`: the address,
  whether the server can seal keys, and whether the saved key is unreadable.
  Never the key. Saving with a blank key keeps the saved one.
- Posters come through `GET /api/arr/poster/:service/:id`, which fetches
  `/api/v3/mediacover/:id/poster-250.jpg` with the key. The page never sees
  the key or the servers' addresses, the images are small, and they work
  without internet access.

## Sync

`server/utils/arr.ts`, started by `server/plugins/arr.ts`, polls every 60s
while either server is saved. Per server, in parallel:

| Section | Call | Notes |
| ------- | ---- | ----- |
| Downloading | `GET /api/v3/queue?pageSize=50` (+ `includeSeries/includeEpisode`, or `includeMovie`) | Grouped by `downloadId`: a season pack is one row ("Season 4 · 8 episodes"). State from `status` + `trackedDownloadState`; import problems show their status message in red. |
| Coming up | `GET /api/v3/calendar?start&end` | 6h ago to 7 days ahead. Episodes by `airDateUtc`; movies by the earliest of cinemas / digital / physical release inside the window. |
| Recently added | `GET /api/v3/history?eventType=3` (downloadFolderImported), newest 40 | Grouped by `downloadId`, merged across both, newest 12 shown. |

- Both servers merge into one `ArrFeed` (`shared/types/arr.ts`): downloads
  ordered downloading, importing, warning, queued, paused, failed, then by
  ETA; upcoming soonest first (20 max).
- One server failing keeps its last lists and sets its
  `services[service].error`, shown at the top of the page and in Settings;
  the other server still updates.
- An `{ kind: 'arr', feed }` HomeUpdate goes out when the feed changes,
  ignoring ETA drift and sub-percent progress. The stream's snapshot sends
  the feed once the first read has finished.
- `GET /api/arr` waits for the first read after a start, so SSR doesn't
  render an empty page. `stores/arr.ts` is awaited in `app.vue`.
- Saving or removing a server restarts the poll and calls
  `publishSidePages()`.

Status lines (`app/utils/arr.ts`): "60% · 12m left", "Paused at 25%",
"Queued", "Importing", "Airs 9:45am tomorrow", "Digital release Tue",
"Added 1h ago".

## Components

- `MediaPage.vue`: the page. `SeerrRequests`, then the Sonarr / Radarr
  sections.
- `MediaSection.vue`: heading + count + rows (or skeletons).
- `ArrItem.vue`: poster, title, episode/year, status line, optional
  progress bar. `MediaPoster.vue` is shared with Seerr.
- `settings/Media.vue`: the Settings section, one `SettingsServiceServer`
  per server (Seerr, Sonarr, Radarr). That component is the generic
  address + API key form for any server whose config route answers
  `{ keyConfigured, url, keyUnreadable }`.

## API

| Route | Does |
| ----- | ---- |
| `GET /api/arr` | `ArrFeed` |
| `GET /api/arr/:service/config` | `ArrConfigView` (no key) |
| `PUT /api/arr/:service/config` | `{ url, apiKey? }`: checks, then saves |
| `DELETE /api/arr/:service/config` | Forget that server |
| `GET /api/arr/poster/:service/:id` | Poster image (series id / movie id) |

`:service` is `sonarr` or `radarr`.

## Not yet

- Controls (pause, remove from queue, search). The first version is
  read-only.
- Webhooks for instant updates (the 60s poll is the only trigger now).
