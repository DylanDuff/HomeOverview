# HomeOverview

Household dashboard for a wall-mounted touchscreen: summary, calendar, todos,
email, news, weather and Home Assistant controls over a live sky scene.
Nuxt 4, Vue 3, Tailwind CSS v4, pnpm.

```bash
pnpm install
cp .env.example .env   # fill in the tokens
pnpm dev               # http://localhost:3000
pnpm build && pnpm start
```

## Documentation

- [Home Assistant controls](docs/home-assistant.md): supported devices, names, choosing what the side panel shows
- [Wall frame kiosk](docs/kiosk.md): the `window.HomeHQ` bridge and screen automation
- [MCP server](docs/mcp.md): tools for agents, auth
- [Summary format](docs/summary-format.md): the agent's writing spec for Latest Updates

Architecture notes for contributors live in [CLAUDE.md](CLAUDE.md).
