# HomeOverview

A wall-mounted home dashboard (Nuxt 4, Vue 3, Tailwind CSS v4) for a low-end
touchscreen frame: summary, news, calendar, lists, email and Home Assistant
controls over a live sky, a background photo, or one of several flat themes.

```bash
pnpm install
cp .env.example .env   # fill in tokens
pnpm dev               # http://localhost:3000
pnpm build && pnpm start
```

## Docs

- [Performance](docs/performance.md): what costs time on the frame, how it was measured, rules that keep it cheap
- [Settings page](docs/settings.md): sections, building blocks, adding a section, why it and the dashboard are kept alive (and the dashboard kept laid out)
- [Email](docs/email.md): IMAP accounts, password encryption, live sync, the reader dialog, archive and long-press actions
- [Seerr requests](docs/seerr.md): approve or decline media requests from the side panel
- [Sonarr and Radarr](docs/arr.md): downloads, upcoming releases and recent imports on the Media page
- [Home Assistant controls](docs/home-assistant.md): supported devices, names, choosing what the side panel shows
- [Reminders](docs/reminders.md): the Lists page checklist, ticking, due dates, rename and delete
- [Themes](docs/themes.md): Sky, Ink, Paper, Linen, Night, Bauhaus, Gallery and Christmas, colour tokens, adding a theme
- [Background photo](docs/backdrop.md): the photo behind Gallery (upload, Unsplash pick or rotating Unsplash search)
- [Live sync](docs/live-sync.md): how Home Assistant state reaches the frame and recovers from dropped connections
- [Side panel](docs/side-panel.md): pinned on large screens, tap or drag the handle elsewhere, page order, pull to refresh
- [Responsive layout](docs/responsive.md): phones and tablets, viewport vs container breakpoints
- [Wall frame kiosk](docs/kiosk.md): the frame's `window.HomeHQ` bridge
- [MCP server](docs/mcp.md): agent access at `/mcp`, including full reminders management (list, edit, delete, move)
- [Summary format](docs/summary-format.md): the agent's writing spec
- [Agent-composed views](docs/agent-ui.md): the catalogue agents compose dashboard views from over MCP ([design notes](docs/agent-ui-design.md))

Architecture notes for contributors live in [CLAUDE.md](CLAUDE.md).
