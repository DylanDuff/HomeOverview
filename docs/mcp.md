# MCP server

The dashboard exposes an MCP server so an agent can read the household's
state and act on it. It runs inside the Nuxt app at `/mcp` (Streamable HTTP,
stateless). Code: `server/routes/mcp.ts` and `server/utils/mcpServer.ts`.

## Tools

| Tool | Does |
|---|---|
| `general_context` | Read-only. Local time, compact weather, calendar events, open todo items, and when the summary and email list were last published. |
| `home_context` | Read-only. Every light (state, brightness), the TV (power, open app, volume, mute), the other devices on the side panel (switches, climate, scenes…; see `docs/home-assistant.md`), the wall frame's screen state, and presence (people, motion sensors). |
| `control_screen` | Wake, dim or sleep the wall frame, optionally until a wake time, or set its brightness. Sent over the live stream; only the kiosk acts on it. See `docs/kiosk.md`. |
| `set_summary` | Publishes the "Latest Updates" summary. Validated against `docs/summary-format.md`. Structural errors reject it. Style issues come back as warnings. Pushed to open dashboards live. |
| `set_emails` | Replaces the Email page's list and the header's email count. The agent decides which emails matter. An empty list clears it. Refused while IMAP accounts are set up in Settings > Email, since the inbox then syncs itself ([email.md](email.md)). |
| `add_calendar_event` | Creates an event via HA `calendar.create_event`. Timed (ISO 8601) or all-day. |
| `add_todo_item` | Adds an item to an HA todo list, by name or entity id. |
| `complete_todo_item` | Marks an open item done. |

`set_summary`'s description embeds `docs/summary-format.md` (bundled as a
Nitro server asset). Edit that file to change how the agent writes.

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
  summaries and emails live in `.data/agent` (Nitro storage, fs driver).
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
