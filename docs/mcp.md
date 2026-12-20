# MCP server

The dashboard exposes an MCP server so an agent can read the household's
state and act on it. It runs inside the Nuxt app at `/mcp` (Streamable HTTP,
stateless). Code: `server/routes/mcp.ts` and `server/utils/mcpServer.ts`.

Email isn't exposed here: the inbox syncs over IMAP ([email.md](email.md)), and agents that need mail use their own mail access.

## Tools

| Tool | Does |
|---|---|
| `general_context` | Read-only. Local time, compact weather, calendar events, open todo items, and when the summary was last published. |
| `home_context` | Read-only. Every light (state, brightness), the TV (power, open app, volume, mute), the other devices on the side panel (switches, climate, scenes…; see `docs/home-assistant.md`), the wall frame's screen state, and presence (people, motion sensors). |
| `control_screen` | Wake, dim or sleep the wall frame, optionally until a wake time, or set its brightness. Sent over the live stream; only the kiosk acts on it. See `docs/kiosk.md`. |
| `set_summary` | Publishes the "Latest Updates" catch-up paragraph (`text` plus `priorities`). Validated against `docs/summary-format.md`. Anything over the limits (length, markup, priorities) is rejected. Style issues come back as warnings. Pushed to open dashboards live. |
| `add_calendar_event` | Creates an event via HA `calendar.create_event`. Timed (ISO 8601) or all-day. |
| `settings_context` | Read-only. What Settings shows: theme, side panel page order, Home page devices (and every device that could go there), shown calendars, News feeds, and the wall frame's own settings as it last reported them. See [Settings](#settings). |
| `update_settings` | Changes any of those. Pass only what should change; lists replace the whole setting. See [Settings](#settings). |
| `list_todo_items` | Read-only. Every HA todo list (or one) with its items: uid, text, status, due, description. Open items only unless `includeCompleted`. Each list carries `supports` (which fields it can store). |
| `add_todo_item` | Adds an item to a list, with optional due (date or date and time) and description. |
| `update_todo_item` | Renames, completes or reopens (`status`), sets or clears (`null` / `""`) due and description. Only the fields passed change. |
| `complete_todo_item` | Marks an open item done. Shortcut for `update_todo_item` with `status: completed`. |
| `delete_todo_items` | Removes items by uid or text, and/or every completed item (`completed: true`). All-or-nothing on lookup. |
| `move_todo_item` | Copies an item to another list (text, status, and the due and description that list supports), then removes the original. |
| `get_ui_catalogue` | Read-only. What an agent-composed view can reference: lights, to-do lists, bindable `{{paths}}` with current values, sections, icons, themes, panel pages, and the current view. See [agent-ui.md](agent-ui.md). |
| `set_view` | Publishes a view composed from the catalogue (`main` column or `inline` under the header, optional expiry). Validated; pushed live. |
| `update_view_data` | JSON merge patch on the view's own `data`; the layout and answers stay. |
| `get_view_events` | Answers tapped on the view (`choices`, `reply` buttons), oldest first; reading clears the queue. |
| `clear_view` | Removes the view and unread answers; the dashboard shows its own layout. |

### Reminders (todo tools)

Lists are matched by entity id or name (case-insensitive). Items are matched
by uid, or by exact text (case-insensitive) when that picks one item. Open
items win a tie; if several still match, the tool fails with their uids so
the agent can retry. The lists are whatever `todo.*` entities HA has,
including ones HA syncs with Apple Reminders.

Writes go through `server/utils/todos.ts`, shared with `POST /api/todos`:

- `callTodoService()` calls `todo.<service>` and rethrows HA's 400 reason
  (e.g. "does not support setting field 'due_date'") instead of ofetch's
  status line. The MCP SDK returns it to the agent as a tool error.
- `todoFields()` turns `{ due, description }` into HA fields: `YYYY-MM-DD`
  is `due_date`, any other value `due_datetime`, `null` / `""` clears. It
  reports fields the list can't store, from `TodoList.supports`
  (`toTodoList()` in `haEntities.ts` reads HA's `supported_features`). Add
  and edit refuse those; move drops them and says so.
- `findTodoItem()` is the uid-or-text lookup above.

HA has no move service, so a move is `add_item` on the destination, then
(for a completed item) `update_item` on the new copy, then `remove_item` on
the source. Adding first means a failure never loses the item. The copy
gets a new uid.

`set_summary`'s description embeds `docs/summary-format.md` (bundled as a
Nitro server asset). Edit that file to change how the agent writes.

## Settings

`settings_context` and `update_settings` (`server/utils/mcpSettings.ts`,
registered from `mcpServer.ts`) cover the settings an agent might sensibly
change. Two kinds, handled differently:

- **Household-wide** (`theme`, `panelPages`, `homePanel`, `hiddenCalendars`,
  `newsFeeds`). Written through the same `PUT` routes Settings uses
  (`/api/theme`, `/api/side-pages`, `/api/ha/panel`, `/api/calendars`,
  `/api/feeds`), so the same checks apply (feeds are fetched and must parse,
  panel ids need a panel domain, unknown calendars are dropped) and the
  usual live update reaches every dashboard. `homePanel: null` resets the
  Home page to the default (TV and every light). A rejected setting comes
  back with the route's message; the others in the same call still apply.
- **The wall frame's own** (`frame`: `effects`, `panelMode`, `sleepAt`,
  `wakeAt`, `idleDimMinutes`, `presenceEntity`). These live in the frame's
  localStorage, so the tool sends a `{ kind: 'frameSettings', settings }`
  update on the live stream. Only a page inside the kiosk applies it
  (`plugins/haLive.client.ts`, through `useSettingsStore().apply()`), and
  `plugins/kiosk.client.ts` reports the result back with its screen state
  (`POST /api/kiosk/state`), which is what `settings_context` shows. If the
  frame is offline nothing applies; there's no queue. Brightness stays on
  `control_screen`.

The fields and their validation are shared
(`shared/utils/deviceSettings.ts`, `FRAME_SETTING_KEYS`): the store loads
localStorage with them, the server checks the frame's reports with them,
and the frame checks incoming updates with them. To let agents change
another per-device setting, add its key to `FRAME_SETTING_KEYS` and a field
to `SETTINGS_INPUT.frame`.

Left out on purpose: email accounts, hidden senders, Seerr / Sonarr /
Radarr and the background photo (credentials or uploads), and
`panelOpen` / `debugPanel` (for whoever is at the screen).

## Auth

`/mcp` accepts either of two credentials (`server/utils/mcpAuth.ts`). With
neither configured it returns 404.

- **Cloudflare Access (internet, through the tunnel).** Access runs the OAuth
  flow for MCP clients (Managed OAuth) and forwards a signed JWT in the
  `Cf-Access-Jwt-Assertion` header. The app verifies it against
  `https://<team>.cloudflareaccess.com/cdn-cgi/access/certs`, checking `iss`
  and `aud`, so a misconfigured tunnel can't skip Access. Set
  `NUXT_CF_ACCESS_TEAM_DOMAIN` (e.g. `myteam.cloudflareaccess.com`) and
  `NUXT_CF_ACCESS_AUD` (the Access app's Application Audience tag).
- **Bearer token (LAN).** `Authorization: Bearer <NUXT_MCP_TOKEN>` for clients
  that reach the app directly. Generate with `openssl rand -hex 32`.

## Connecting a client

Claude Code, from a machine on the home network:

```bash
claude mcp add --transport http home-overview http://homeview.thinky/mcp \
  --header "Authorization: Bearer <token>"
```

For local development use `http://localhost:3000/mcp`.

## Deployment (Coolify)

- Set `NUXT_MCP_TOKEN` in the app's environment.
- Mount a persistent volume at the app's `.data` directory. Published
  summaries live in `.data/agent` (Nitro storage, fs driver).
  Without the volume they're lost on redeploy and the dashboard falls back to
  dummy data. To move them to Redis or a database, change the `agent` mount
  in `nuxt.config.ts`. No code changes.

## Exposing it outside the network

Publish only the `/mcp` path through the Cloudflare Tunnel. Every other route
is unauthenticated. Put a Cloudflare Access self-hosted application on that
hostname with:

- An Allow policy for the household's identities only.
- **Advanced settings > Managed OAuth** on, with dynamic client registration
  allowing localhost and loopback (Claude Code) and the claude.ai connector
  callback URL.
- Access token lifetime 15 minutes, grant session 1 to 2 weeks.

Then add a claude.ai connector (or `claude mcp add`) with just the URL. The
client discovers Access's OAuth endpoints from the 401 and signs you in.
