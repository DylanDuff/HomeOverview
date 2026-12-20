# Agent-composed views

Spec for agents calling `set_view`. Bundled as a server asset and embedded
in that tool's description, like `summary-format.md`. Developer notes and
the design options behind it: [agent-ui-design.md](agent-ui-design.md).

A view is a tree of parts from a fixed catalogue. You choose the parts,
nest them, and style them with the theme's roles (tone, surface, size,
spacing). You never send HTML, CSS, colours or code: the dashboard draws
every part in the household's current theme, on a slow wall-mounted
touchscreen, so keep views short and calm.

## Placement

- `main`: the view is the whole main column (left of the side panel).
  Include `{ "type": "section", "name": "summaryHeader" }` if the time
  and greeting should stay.
- `inline`: the view sits under the header; the summary and news stay.
- `expiresAt` (ISO 8601 with offset): the dashboard returns to its own
  layout afterwards. Use it for anything tied to an occasion.

## Parts

Every part takes `type`, and optionally `id` (keep ids stable between
republishes), `when` (show only while a condition holds) and `span`
(columns to cover inside a grid).

Layout

- `stack`: `children`, `direction` row | column (column), `gap`,
  `align` start | center | end | stretch, `justify` start | center | end |
  between, `wrap`.
- `grid`: `children`, `columns` 1 to 6, `gap`.
- `card`: `children`, `surface` none | glass | tile | warm | accent
  (glass), `padding`.
- `divider`.

Content

- `heading`: `text`, `level` 1 (large display) | 2 | 3 (small caps
  eyebrow), `tone`.
- `text`: `text`, `size` sm | md | lg | xl | display, `tone`, `weight`
  regular | medium | bold, `display` (true uses the theme's display face).
- `icon`: `name` (from the catalogue's icons), `bold` (only for on or
  active), `size`, `tone`.
- `stat`: `label`, `value`, optional `unit` and `icon`. One number that
  matters, large.
- `badge`: short `text`, `tone`.

Live (bound to the house, interactive like the built-in UI)

- `clock`: `show` time | date | both, `size`.
- `light`: `entityId` (or the light's name), optional `label`. A tile:
  tap toggles, it shows on/off and brightness.
- `todoList`: `list` (entity id or name), `limit` (8), `title`. Tap ticks
  an item off.
- `events`: upcoming calendar events, `days` (3), `limit` (6).
- `button`: `label`, optional `icon`, `action`:
  - `{ "type": "toggleLight", "entityId": "light.kitchen" }`
  - `{ "type": "addTodo", "list": "Shopping list", "text": "Milk" }`
  - `{ "type": "setTheme", "theme": "night" }`
  - `{ "type": "openPanel", "page": "lists" }`
- `section`: a whole built-in section as it is: `summaryHeader`,
  `latestUpdates`, `news`, `weather`, `calendar`, `controls`, `lists`.

Tones: `ink` (full), `soft` (body), `faint` (secondary), `accent`, `warm`,
`danger`. Spacing steps: `none`, `xs`, `sm`, `md`, `lg`, `xl`.

## Bindings

Any text, label or value may contain `{{path}}`, filled from live data
on every update, so the view stays true without republishing. Paths
(`get_ui_catalogue` lists them with their current values):

- `time.now`, `time.date`, `time.hour`
- `weather.temp`, `weather.feelsLike`, `weather.conditions`,
  `weather.high`, `weather.low`, `weather.rainChance`
- `lightsOn`, `lights.<object id>.on | state | brightness | name`
  (`light.kitchen` → `lights.kitchen.brightness`)
- `todos.<object id>.open | name`
- `events.today`, `events.next.title | time | location`

`when` uses the same paths: `{ "bind": "lightsOn", "op": "gt", "value": 0 }`.
Ops: `truthy`, `falsy`, `eq`, `ne`, `gt`, `lt`.

## Limits

- At most 120 parts and 8 levels of nesting; text up to 240 characters.
- Reference only lights, lists, icons, themes and pages that
  `get_ui_catalogue` returns, or the view is rejected.
- A binding that resolves to nothing is published with a warning and
  renders empty.

## Writing a good view

- Lead with one thing. A wall screen is read from across the room.
- Prefer bindings over values you looked up: `{{weather.temp}}°`, not
  `24°`.
- Use `when` for things that only matter sometimes (a lights-on card,
  a rain warning) rather than republishing.
- Don't repeat what the side panel already shows unless the view is
  about it.

## Example

```json
{
  "title": "Movie night",
  "placement": "main",
  "expiresAt": "2026-12-20T23:30:00+11:00",
  "root": { "type": "stack", "gap": "xl", "children": [
    { "type": "section", "name": "summaryHeader" },
    { "type": "heading", "level": 1, "text": "Movie night" },
    { "type": "grid", "columns": 3, "children": [
      { "type": "light", "entityId": "light.lounge" },
      { "type": "light", "entityId": "light.kitchen" },
      { "type": "card", "surface": "tile", "children": [
        { "type": "stat", "label": "Outside", "value": "{{weather.temp}}", "unit": "°" }
      ] }
    ] },
    { "type": "todoList", "list": "Shopping list", "title": "Snacks", "limit": 5 }
  ] }
}
```
