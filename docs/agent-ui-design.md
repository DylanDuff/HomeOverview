# Agent-composed UI: design notes

Exploration (not merged). Goal: let an agent decide what the dashboard
shows and how it's arranged, over MCP, instead of only filling the
summary. The agent-facing spec is [agent-ui.md](agent-ui.md).

## Options considered

| | What the agent sends | Freedom | Safety / frame cost | Theme fit |
|---|---|---|---|---|
| A. Arrange built-in sections | Which sections, in what order and size | Low | Trivial | Perfect |
| B. Declarative catalogue (prototyped) | A JSON tree of parts from a fixed catalogue, styled with theme roles, bound to live data, with named actions | Medium-high | Validated server-side, no code runs; renders like any Vue component | Follows every theme automatically |
| C. Agent-written HTML/CSS in a sandboxed iframe | Arbitrary markup plus a `postMessage` bridge for actions | Total | Needs an XSS sandbox, blows the Chrome 106 / 1 GB frame budget, can't share the live store | Agent has to re-implement each theme |
| D. MCP Apps (`ui://` resources) | HTML the MCP *host* renders | Total, but in Claude's chat, not on the wall | Host's sandbox | None |

B is the one that fits the frame: same idea as Google's A2UI (a catalogue
the client trusts, the agent only composes) and similar libraries.
A is a strict subset of B (`section` parts), so B doesn't close that door.
C stays possible later as one more catalogue part (`embed`) rendered in
the existing `sandbox=""` reader iframe. D is complementary: the same
catalogue could be rendered inside Claude's chat as an MCP App so an
agent can preview a view before publishing it.

## How the prototype works

- **Catalogue**: `shared/types/agentView.ts`. Layout (`stack`, `grid`,
  `card`, `divider`), content (`heading`, `text`, `icon`, `stat`,
  `badge`), live parts (`clock`, `light`, `todoList`, `events`,
  `button`) and `section` (a built-in section as-is). Styling is roles
  only (`tone`, `surface`, `size`, spacing steps) mapped to theme tokens.
- **Bindings**: strings may hold `{{path}}`; `shared/utils/agentData.ts`
  builds the data from the same stores the dashboard renders
  (`useAgentData`) and, on the server, from the same routes, so
  `get_ui_catalogue` shows the agent current values. `when` hides a part
  unless a condition holds. A view stays true without republishing.
- **Actions**: a closed set (`toggleLight`, `addTodo`, `setTheme`,
  `openPanel`), run through the existing stores (`useAgentActions`).
- **Validation**: `server/utils/agentView.ts`. zod for shape, then
  references (lights, lists, icons, themes, pages), limits (120 parts,
  depth 8), and warnings for bindings that resolve to nothing.
- **Transport**: MCP `get_ui_catalogue` / `set_view` / `clear_view`
  (`server/utils/mcpAgentView.ts`), stored in the `agent` mount, pushed
  as a `{ kind: 'view' }` HomeUpdate; `GET /api/agent/view` for SSR.
- **Placement**: `main` replaces the main column, `inline` sits under
  the header. `expiresAt` hands the screen back.
- **Rendering**: `components/agent/` (`AgentView` → recursive
  `AgentNode`). Grids fall back to two columns in a narrow container.

## Round 2: the agent's own content, and answers

Feedback on round 1: views mostly rebuilt what the side panel already
shows. Round 2 makes the agent the source of content:

- **View data**: `set_view` takes `data` (32 KB JSON). Parts bind to it
  (`{{data.…}}`, or `{ bind: 'data.…' }` for rows). `update_view_data`
  applies a JSON merge patch (`patchAgentViewData`), so an agent that
  runs on a schedule moves a parcel along without resending the layout.
  Layout and data are separate, as in A2UI.
- **Content parts**: `list`, `table`, `timeline`, `progress`,
  `countdown`, `chart` (SVG), `qr` (uqr matrix as SVG rects, dark on
  light via `--qr-light` / `--qr-dark`), `image`.
- **Images** go through `GET /api/agent/image`: only URLs in the current
  view, public hosts only (each redirect re-checked), images only (no
  SVG), 3 MB cap. The frame never fetches a third-party URL.
- **Answers**: `choices` parts and `reply` buttons `POST
  /api/agent/answer`; the server accepts only answers the view offers,
  stores the latest per question in `view.answers` (shown on every
  screen), and queues an event for `get_view_events`. The agent acts on
  it on its next run.

Not done yet: waking the agent the moment someone answers (a webhook to a
Claude trigger), and several agents' cards side by side (slots).

## Round 3: the hallway plan

Dylan's own agent reviewed his real fortnight and proposed three cards for
a hallway screen ("before you leave", "while things are closed"): a
Heading out card (leave-by countdown, ticket QR, checklist, "Leaving at
7:30?"), a property-manager-closed card (urgent repairs, after-hours
number, portal QR, no home address) and a holiday-stretch timeline. It
asked for a freshness line on every card, because the summary once sat
two days stale. That added:

- `from` / `until` on any part (the outing card shows on its day and
  disappears once it starts; a question only before a deadline).
- `refreshMinutes` on the view and an `updated` part ("Updated 12 min
  ago"), amber (`--warning`) once a refresh is missed.
- `timeline` `direction: row` for a stretch of days; it stacks on phones.
- Grids collapse to one column in a narrow container.

The agent also listed what never goes on a shared screen (payslips,
rent, account alerts beyond a count, investments, work mail). That's a
rule for the agent's prompt, not something the catalogue can enforce.

## Open questions

- One view, or several named slots (main, panel page, overlay)?
- Should Settings list and clear the current view, and show who set it?
- Per-device views (frame vs phone), or always household-wide?
- Allow agent colour within limits (one accent per view), or roles only?
- More actions (scenes, media, brightness) vs. keeping the set small.
- Should an answer start the agent straight away (webhook to a trigger)
  or wait for its next scheduled run?
- Does a view schedule (morning board, evening board) belong in the
  dashboard or in the agent that publishes it?

## Known gaps in the prototype

- No undo / history; `set_view` replaces.
- `events` and `todoList` are simpler than the side panel versions (no
  1.5s undo, no long press).
- Times in bindings are formatted on whichever side renders; SSR and the
  frame both run in the household's time zone, other servers would not.
