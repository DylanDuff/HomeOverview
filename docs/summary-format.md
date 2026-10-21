# Summary format

The "Latest Updates" section and the header's event count both render one
payload from `GET /api/updates`. Whatever produces it (dummy scenarios now,
an agent later) must follow this spec. The **Rules** sections are written to
be lifted into the agent's system prompt.

Types: `shared/types/summary.ts`. Parser: `app/composables/useSummaryParser.ts`.

## Payload

The author picks the layout to suit the content:

```ts
type Summary =
  | { layout: 'highlights', paragraphs: string[] }     // prose, one paragraph per topic
  | { layout: 'list', lead?: string, items: string[] }   // one tag per item
```

- **highlights**: the day is a story. A few items need context to make
  sense ("Leave by 3:05 to beat school traffic"). Renders as paragraphs.
  Tagged items are coloured inline text. `important` ones become chips.
- **list**: the day is a set of separate things. Roughly 4+ dated items, or
  little connecting context. Renders a one-sentence lead, then a row per
  item: icon · label · note · date.

## Tags

| Tag | Use for | `date` |
|---|---|---|
| `<calendar>` | A scheduled event | Required |
| `<deadline>` | Something due | Required |
| `<action>` | Something the user should do | Optional |
| `<weather-alert>` | Weather worth acting on | Required |
| `<fyi>` | Low-priority info | Optional |

Attributes:

- `date="YYYY-MM-DD"`: rendered as `today`, `tomorrow`, a weekday within the
  week (`Thu`), else `2 Nov`.
- `important` (boolean): chip in highlights, accented row in lists.
- `note="…"`: list layout only. A short secondary detail shown dimmed after
  the label ("Leave by 3:05", "$184.20").

## Rules: choosing the layout

1. Use **highlights** when the items depend on each other or need a sentence
   of context each. Use **list** when they don't.
2. Never mix. A list's `lead` has no tags. Highlights `paragraphs` hold no lists.

## Rules: chips (`important`)

1. **At most two per summary**, ideally one. A chip is for what the user must
   not miss: severe or plan-changing weather, something due or happening
   today, an overdue action.
2. **Label, not sentence.** 1–3 words naming the thing: `Thunderstorms`,
   `BAS lodgement`, `Pay electricity bill`. Never adjectives of time or
   likelihood ("likely", "Thursday afternoon").
3. **When goes in `date`, never in the label.** The chip renders
   `Thunderstorms | Thu` from `<weather-alert important date="…">Thunderstorms</weather-alert>`.
4. **The sentence carries the detail.** Write around the chip without
   repeating the date: "`[Thunderstorms | Thu]` are likely in the
   afternoon."

## Rules: writing style (all copy)

1. **Short sentences, one idea each.** Break a thought into two sentences
   rather than joining clauses with commas, "so" or "and".
2. **No em dashes, no semicolons.** Use a full stop instead.
3. Plain, direct wording. No filler ("Just a heads up", "Don't forget").

## Rules: highlights paragraphs

1. **One paragraph per topic**, e.g. today's plans, admin and deadlines,
   weather and the house, FYIs. Long summaries are fine as long as they're
   broken up this way. Keep each paragraph to 1–3 sentences. No Markdown.
2. Order paragraphs by what matters now. Severe weather or anything
   happening today goes first.
3. Non-important tags wrap words that read naturally in the sentence
   ("You've got `<calendar …>the dentist at 3:30pm</calendar>`"). They render
   as coloured text, so the sentence must still make sense.
4. Don't end a sentence on a chip. Punctuation after a chip renders detached.
5. If the prose names a day, it must match the tag's `date`.

## Rules: list items

1. **Label**: what it is, 1–4 words, plus a time if it has one
   (`Gym class 6:30am`). **Note**: the single most useful detail, ≤ 5 words.
   No dates in either. Use `date`.
2. Order by what matters now: important items first, then today's in time
   order, then upcoming by date, then FYIs.
3. At most ~6 items. If there are more, drop FYIs and far-off dates first.
4. `lead` is one or two short sentences framing the day ("An early start
   tomorrow. One bill to sort before bed."). Optional when the items speak
   for themselves.

## Rules: general

- **Each `<calendar>` tag is counted by the header** ("You have N events").
  Tag every event exactly once.
- **Lead with what matters now.** Severe weather or same-day deadlines first.
- **Write for when it'll be read.** "Clears by 10am" is wrong by evening.
  The summary must be regenerated through the day.

## Dummy scenarios

`server/api/updates.get.ts` holds reference examples of every rule above.
Tap the scenario pill next to the heading, or use `?summary=<name>`:

| Name | Layout | Exercises |
|---|---|---|
| `morning` | highlights | Narrative day, one weather chip. Default before 3pm |
| `evening` | list | Tomorrow-focused items with notes. Default after 3pm |
| `busy` | list | Stress test: 9 items (over the ~6 guideline) |
| `quiet` | highlights | Nearly empty. Header shows emails only |
| `alert` | highlights | Severe weather chip leading |

## Open questions

- Should the header count only **today's** `<calendar>` tags? In `evening`
  both events are tomorrow, yet the header says "You have 2 events".
- Push vs pull: does an agent regenerate on a schedule and store the result,
  or does the API call the agent on request?
- Response metadata: `generatedAt` (show staleness), `validUntil`?
