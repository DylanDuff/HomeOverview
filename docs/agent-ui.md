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
- `refreshMinutes`: how often you will refresh the data; `updated` parts
  warn when you miss it.

## Parts

Every part takes `type`, and optionally `id` (keep ids stable between
republishes), `when` (show only while a condition holds), `from` /
`until` (ISO 8601: show only in that window, e.g. an outing's card on its
day until it starts) and `span` (columns to cover inside a grid).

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
  - `{ "type": "reply", "value": "Yes" }`: sends an answer back to you
    (see [Answers](#answers)); give the button an `id`
- `section`: a whole built-in section as it is: `summaryHeader`,
  `latestUpdates`, `news`, `weather`, `calendar`, `controls`, `lists`.

Your content (what the house doesn't know: parcels, school notices,
recipes, scores, trips). Row lists take inline rows or
`{ "bind": "data.<key>" }` to read them from the view's `data`.

- `list`: `items` of `{ title, detail?, meta?, icon? }`, `numbered`,
  `limit`.
- `table`: `columns` (up to 6), `rows` (arrays of strings).
- `timeline`: `items` of `{ time?, title, detail?, state: done | current
  | upcoming }`, `direction` column | row (row for a stretch of days, up
  to about 8 steps). A delivery, a recipe's steps, a trip.
- `progress`: `label`, `value` (number or a binding), `max` (100),
  `detail`.
- `countdown`: `to` (ISO 8601), `label`. Days and hours, or hours and
  minutes, on the minute tick.
- `chart`: `points` of `{ label, value }`, `kind` bar | line, `unit`.
  Up to about 12 points; no axes.
- `qr`: `value` (a URL or text to open on a phone), `caption`.
- `image`: `src` (public https), `alt`, `aspect` wide | square | tall.
  Fetched through the dashboard's server; never the frame.
- `updated`: "Updated 12 min ago" from your last `set_view` or
  `update_view_data`. Turns amber once `refreshMinutes` (on the view)
  passes with no update. Put one on every card you keep fresh.
- `choices`: `id`, `prompt`, `options` (2 to 6). The household taps one;
  it shows as chosen on every screen and comes back to you.

Tones: `ink` (full), `soft` (body), `faint` (secondary), `accent`, `warm`,
`danger`. Spacing steps: `none`, `xs`, `sm`, `md`, `lg`, `xl`.

## Your data

`set_view` takes `data`, any JSON object (32 KB at most). Bind to it with
`{{data.parcel.status}}` in text and `{ "bind": "data.parcel.steps" }` for
rows. When something moves on, call `update_view_data` with a JSON merge
patch (objects merge, `null` removes, arrays replace) instead of resending
the layout; the screen updates in place and keeps its answers.

## Answers

Taps on `choices` options and `reply` buttons queue up for
`get_view_events` (oldest first; reading clears them). Act on the answer
(add ingredients, book the thing), then update the view so it shows the
outcome. The latest answer per question is also in `currentView.answers`
from `get_ui_catalogue`. Republishing with `set_view` clears answers.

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
- `data.…`: your own `data`

`when` uses the same paths: `{ "bind": "lightsOn", "op": "gt", "value": 0 }`.
Ops: `truthy`, `falsy`, `eq`, `ne`, `gt`, `lt`.

## Limits

- At most 120 parts and 8 levels of nesting; text up to 240 characters;
  30 rows per list; 32 KB of data.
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
- Bring what the house doesn't know. The side panel already shows lights,
  lists, calendar and media; a view earns its space with your content
  (from your mail, calendar, the web) and questions only you can act on.

## Example

```json
{
  "title": "Parcel and dinner",
  "placement": "inline",
  "data": { "parcel": { "status": "In transit", "step": 2, "steps": [
    { "title": "Picked up", "time": "Thu", "state": "done" },
    { "title": "In transit", "time": "Fri", "state": "current" },
    { "title": "Delivered", "state": "upcoming" }
  ] } },
  "root": { "type": "grid", "columns": 3, "gap": "lg", "children": [
    { "type": "card", "span": 2, "children": [
      { "type": "heading", "level": 3, "text": "Your parcel" },
      { "type": "progress", "label": "{{data.parcel.status}}", "value": "{{data.parcel.step}}", "max": 3 },
      { "type": "timeline", "items": { "bind": "data.parcel.steps" } }
    ] },
    { "type": "card", "surface": "accent", "children": [
      { "type": "choices", "id": "dinner", "prompt": "Dinner tonight?", "options": ["Tacos", "Pasta"] }
    ] }
  ] }
}
```

Later: `update_view_data` with `{ "parcel": { "status": "Delivered", "step": 3 } }`,
and `get_view_events` returns `[{ "source": "dinner", "value": "Tacos", … }]`.
