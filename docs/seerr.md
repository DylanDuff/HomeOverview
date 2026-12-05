# Seerr requests

The Requests section at the top of the side panel's Media page lists media
requests waiting for approval on
the household's [Seerr](https://docs.seerr.dev) server (the successor to
Overseerr and Jellyseerr), and approves or declines them from the wall.

## Setup

1. `NUXT_EMAIL_KEY` must be set on the server (see [email.md](email.md#setup)).
   The same key seals the Seerr API key, so there is no second secret to
   manage.
2. In Seerr: Settings > General > API Key, copy the key.
3. Settings > Media > Add Seerr: the address with its port (e.g.
   `http://192.168.1.20:5055`) and the key. The server calls
   `GET /api/v1/auth/me` before saving, so a wrong address or key shows up
   there, as does a key whose user lacks `ADMIN` or `MANAGE_REQUESTS`.

LAN addresses are allowed, since Seerr normally lives on the home network.

The Requests section only shows while requests are waiting (or Seerr
can't be read), so never while Seerr isn't saved. The Media page also
carries Sonarr and Radarr ([arr.md](arr.md)) and is hidden from the panel
until any of the three is saved (see
[side-panel.md](side-panel.md#integration-pages-hidden-until-set-up)).

## Security

- The key is sealed with AES-256-GCM (`server/utils/secretBox.ts`) and stored
  in `.data/config/seerr` (`server/utils/seerrConfig.ts`).
- `GET /api/seerr/config` returns `SeerrConfigView`: the address, whether the
  server can seal keys, and whether the saved key is unreadable (the
  encryption key changed). Never the key. Saving with a blank key keeps the
  saved one.
- Only the Nuxt server talks to Seerr. The page never sees the key or
  Seerr's address beyond Settings.

## Sync

`server/utils/seerr.ts`, started by `server/plugins/seerr.ts`:

- Polls `GET /api/v1/request?filter=pending&take=50&sort=added` every 60s
  while a server is saved. Titles, years, posters and synopses aren't in the
  request list, so each title is looked up once via `/api/v1/movie/:tmdbId`
  or `/api/v1/tv/:tmdbId` and cached in memory.
- When the list (or its error) changes, an `{ kind: 'seerr', feed }`
  HomeUpdate goes out on the live stream. The stream's snapshot includes the
  current feed once the first read has finished, so a waking frame catches up.
- A failed read keeps the last list and sets `feed.error` (shown above the
  list and in Settings).
- `GET /api/seerr` waits for the first read after a start, so SSR doesn't
  render an empty page. `stores/seerr.ts` is awaited in `app.vue` with the
  other dashboard stores.
- Saving or removing the server restarts the poll (`restartSeerrSync()`).

Posters load straight from `image.tmdb.org` (w185). If one fails (no poster,
frame offline) `MediaPoster` shows a placeholder.

## Approving and declining

- Each row (`SeerrRequestItem.vue`) has Approve and Decline. Decline takes a
  second tap within 3s ("Decline?"), since a declined request can't be
  reopened from here.
- Long press a row (`useLongPress`, as on the Email page) for
  `SeerrRequestActions.vue` in a `ControlOverlay`: poster, synopsis, Approve
  and Decline (no second tap, opening the menu is the deliberate step).
- Both use `useSeerrDecision()` → `useSeerrStore().decide()`: the row leaves
  the list at once, then `POST /api/seerr/requests/:id { decision }` calls
  Seerr's `POST /api/v1/request/:id/approve|decline` and returns the fresh
  list. A failure puts the row back and shows the reason under it. Seerr's
  409 (no longer pending) reads "That request was already dealt with."

## API

| Route | Does |
| ----- | ---- |
| `GET /api/seerr` | `SeerrFeed`: pending requests, `configured`, `error`, `checkedAt` |
| `POST /api/seerr/requests/:id` | `{ decision: 'approve' \| 'decline' }`, returns the new feed |
| `GET /api/seerr/config` | `SeerrConfigView` (no key) |
| `PUT /api/seerr/config` | `{ url, apiKey? }`: checks with Seerr, then saves |
| `DELETE /api/seerr/config` | Forget the server |

Types: `shared/types/seerr.ts`.

## Not yet

- Seerr webhooks for instant updates (the 60s poll is the only trigger now).
- Changing quality profile, server or root folder before approving.
