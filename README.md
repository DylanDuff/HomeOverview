# HomeOverview

A wall-mounted home dashboard (Nuxt 4, Vue 3, Tailwind CSS v4) for a low-end
touchscreen frame: summary, news, calendar, lists, email and Home Assistant
controls over a live sky, or a flat ink-on-paper theme.

```bash
pnpm install
cp .env.example .env   # fill in tokens
pnpm dev               # http://localhost:3000
pnpm build && pnpm start
```

## Docs

- [Settings page](docs/settings.md): sections, building blocks, adding a section
- [Email](docs/email.md): IMAP accounts, password encryption, live sync, long-press actions
- [Seerr requests](docs/seerr.md): approve or decline media requests from the side panel
- [Sonarr and Radarr](docs/arr.md): downloads, upcoming releases and recent imports on the Media page
- [Home Assistant controls](docs/home-assistant.md): supported devices, names, choosing what the side panel shows
- [Themes](docs/themes.md): colour tokens, the Ink theme, adding a theme
- [Live sync](docs/live-sync.md): how Home Assistant state reaches the frame and recovers from dropped connections
- [Side panel](docs/side-panel.md): pinned on large screens, tap or drag the handle elsewhere, page order
- [Responsive layout](docs/responsive.md): phones and tablets, viewport vs container breakpoints
- [Wall frame kiosk](docs/kiosk.md): the frame's `window.HomeHQ` bridge
- [MCP server](docs/mcp.md): agent access at `/mcp`
- [Summary format](docs/summary-format.md): the agent's writing spec

Architecture notes for contributors live in [CLAUDE.md](CLAUDE.md).
