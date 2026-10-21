# MCP server

The dashboard exposes an MCP server so an agent can read the household's
state and act on it. It runs inside the Nuxt app at `/mcp` (Streamable HTTP,
stateless). Code: `server/routes/mcp.ts` and `server/utils/mcpServer.ts`.

## Tools

| Tool | Does |
|---|---|
| `general_context` | Read-only. Local time, compact weather, calendar events, open todo items, and when the summary and email list were last published. |
| `home_context` | Read-only. Every light (state, brightness) and the TV (power, open app, volume, mute). |
| `set_summary` | Publishes the "Latest Updates" summary. Validated against `docs/summary-format.md`. Structural errors reject it. Style issues come back as warnings. Pushed to open dashboards live. |
| `set_emails` | Replaces the Email page's list and the header's email count. The agent decides which emails matter. An empty list clears it. |
| `add_calendar_event` | Creates an event via HA `calendar.create_event`. Timed (ISO 8601) or all-day. |
| `add_todo_item` | Adds an item to an HA todo list, by name or entity id. |
| `complete_todo_item` | Marks an open item done. |

`set_summary`'s description embeds `docs/summary-format.md` (bundled as a
Nitro server asset). Edit that file to change how the agent writes.

## Auth

Every request needs `Authorization: Bearer <NUXT_MCP_TOKEN>`. With the
variable unset the endpoint returns 404. Generate a token with
`openssl rand -hex 32`.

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
  summaries and emails live in `.data/agent` (Nitro storage, fs driver).
  Without the volume they're lost on redeploy and the dashboard falls back to
  dummy data. To move them to Redis or a database, change the `agent` mount
  in `nuxt.config.ts`. No code changes.

## Exposing it outside the network

If `/mcp` is published through a Cloudflare Tunnel, keep the bearer token and
add Cloudflare Access in front of it. The tools can change your calendar and
lists.
