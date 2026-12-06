# Settings page

Settings is a full page at `/settings/:section?`, replacing the old modal
sheet. `/settings` opens the first section.

How to get there:

- The settings button in the dashboard's bottom-left corner
  (`OpenSettingsButton.vue`, a glass chip in the theme's tokens).
  Long-pressing the time line used to open settings; it now dims the
  screen (see `docs/kiosk.md`).
- "Edit devices" under the side panel's Home tiles opens `/settings/home-panel`.
- "Dashboard" (top left) goes back to `/`.

## Layout

`app/pages/settings/[[section]].vue` owns the frame: the section list on the
left, the chosen section on the right (its own scroller, max 44rem wide).

Under 48rem (phones, narrow windows) it becomes one column: the title, then
the sections as a sideways-scrolling row of pills (the active one is scrolled
into view), then the section. Under 30rem inline rows stack and two-up button
grids become one column.

On the wall frame the page navigates back to the dashboard after 5 minutes
with no touch, so the wall never sits on settings.

## Kept alive

Going to Settings and back is the slowest tap on the frame if either page
is rebuilt, so `app.vue` keeps both alive:
`<NuxtPage :keepalive="{ include: ['index', '[[section]]'] }" />`. The names
are the page components' file names. It's set on `NuxtPage` rather than in
`definePageMeta`, because Nuxt reads `keepalive` from the page being
entered, so a page without it would drop the cache. `app.vue` also calls
`preloadRouteComponents` for both routes once the app is idle, so the first
tap doesn't wait on loading and compiling a chunk.

What that means for page code:

- `onMounted` runs once. Work for every visit goes in `onActivated` (also
  runs on mount) and `onDeactivated` (also runs before unmount). The 5
  minute return timer and its `pointerdown` listener do this, as does the
  Email section's 10 s status poll.
- Coming back must look like a fresh page, as before: the dashboard scrolls
  its column to the top and shows the first panel page (`index.vue`,
  `SidePager.vue` `onActivated`), and the Settings section remounts on
  every visit (`:key="visit"`) so it fetches its data again.
- Measured at 6x CPU slowdown with in-page taps (production build): back to
  the dashboard 455 ms → 133 ms the first time, 273 ms → 115 ms after that.

## Sections

| Key          | Component                     | Scope                     |
| ------------ | ----------------------------- | ------------------------- |
| `appearance` | `settings/Appearance.vue`     | Theme (household), side panel reveal and performance mode (this screen) |
| `home-panel` | `settings/HomePanel.vue`      | Household (`/api/ha/panel`) |
| `panel-pages` | `settings/PanelPages.vue`    | Household (`/api/side-pages`), see [side-panel.md](side-panel.md#pages) |
| `calendars`  | `settings/Calendars.vue`      | Household (`/api/calendars`) |
| `email`      | `settings/Email.vue`          | Household (`/api/email/accounts`), see [email.md](email.md) |
| `media`      | `settings/Media.vue`          | Household (`/api/seerr/config`, `/api/arr/:service/config`), see [arr.md](arr.md) |
| `news`       | `settings/NewsFeeds.vue`      | Household (`/api/feeds`)  |
| `screen`     | `settings/Screen.vue`         | This screen; frame only   |
| `advanced`   | `settings/Advanced.vue`       | Refresh data, reload (frame), scene debug panel |

Each group says who it applies to ("Shared by every screen in the house" or
"This screen only"), since the two kinds sit side by side.

### Adding a section

1. Create `app/components/settings/<Name>.vue`. It's auto-imported as
   `Settings<Name>`. Its template can have several root nodes; each is laid
   out in the page's column with a consistent gap.
2. Add an entry to `SECTIONS` in `pages/settings/[[section]].vue`:
   `{ key, label, icon, description, component: resolveComponent('Settings<Name>') }`.
   The icon must be in `SOLAR_ICONS` (`utils/solarIcons.ts`).
3. Household-wide settings follow the feeds pattern: a Nitro `config` mount
   value behind `GET/PUT /api/<thing>`, validated server-side, then a live
   update broadcast. Secrets (an IMAP password) stay server-side: never send
   them back to the page, only whether one is set. Email, Seerr, Sonarr and Radarr do this
   with `server/utils/secretBox.ts`.

## Building blocks

All in `app/components/settings/`, styled only with theme tokens so every
theme picks them up.

- `SettingsGroup` (`title`, `description`): uppercase heading plus a tinted
  card (`--glass`, like the side panel). Content goes inside the card.
- `SettingsRow` (`label`, `hint`, `inline`): one setting. Stacked by default;
  `inline` puts a short control beside the label (stacks again on phones).
- `SettingsItem` (`title`, `subtitle`, `icon`, `as`): a list row with trailing
  buttons in its slot. `as="button"` makes the whole row tappable.
- `SettingsButton` (`icon`, `spin`, `strong`): pill action button.
- `SettingsInput`: text field (`v-model`; other attributes go to the
  `<input>`). Used by News and Email.
- `SettingsIconButton` (`icon`, `label`): round icon-only button.
- `SegmentedControl` (shared with the rest of the app) for choices.

## Build stamp

`BuildStamp.vue` sits in the page's bottom-right corner: `Build <commit> ·
<built at>`, so a screen can be checked against the latest deploy.

- `nuxt.config.ts` works out the commit at build time (`SOURCE_COMMIT`,
  which Coolify passes, else `GIT_COMMIT`, else `git rev-parse`, else
  `unknown`) and the build time.
- The server's build goes in `runtimeConfig.public.build` (sent in the
  payload); the page's own commit is baked into the bundle as
  `__PAGE_BUILD__` (`vite.define`, typed in `shared/types/build.d.ts`).
- If they differ, the screen is running a page older than the server (the
  frame doesn't reload itself after a deploy) and the stamp turns red:
  "Page … is older than server …: reload".
- Rendered after mount, so the time is in the screen's time zone.

## SSR

The page is server-rendered like the dashboard. Per-device values come from
`stores/settings.ts`, which `app.vue` loads in `onMounted`, so the first
render uses defaults whichever route the app starts on. Anything that only
exists on the frame must branch on `useOnFrame()` (false until mounted), not
`useKiosk().available`, or hydration mismatches.
