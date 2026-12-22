# Summary format

The "Latest Updates" section renders one payload from `GET /api/updates`:
a single catch-up paragraph. Whatever produces it (an agent through MCP
`set_summary`, or the dummy scenarios) must follow this spec. The **Rules**
sections are written to be lifted into the agent's system prompt.

Types: `shared/types/summary.ts`. Parser: `shared/utils/summaryParser.ts`.
Validation: `server/utils/summaryValidation.ts`.

## How it looks

The paragraph is set large in soft ink. Priority phrases are full ink and
medium weight, so reading only the dark words gives the gist ("the dentist
at 3:30 … the electricity bill … storms"). Nothing else is coloured,
underlined or boxed.

Tapping a priority phrase underlines it and opens its context under the
paragraph: title, when, the context sentence and its source. Tapping it
again (or another phrase) closes or swaps it, and it closes itself after
30 seconds so the screen settles back to the glance.

## Payload

```ts
interface Summary {
  text: string                                 // one paragraph
  priorities: Record<string, SummaryPriority>  // keyed by <em id>
  urgent?: SummaryUrgentEmail[]                // usually omitted, at most 2
}

interface SummaryUrgentEmail {
  from: string     // 1 to 4 words: "Origin Energy"
  context: string  // what's needed and by when, 25 words at most
}

interface SummaryPriority {
  title: string    // 1 to 4 words: "Dentist", "Electricity bill"
  when?: string    // YYYY-MM-DD, or YYYY-MM-DDTHH:mm (local) when it has a time
  context: string  // shown on tap, 25 words at most
  source?: string  // "Family calendar", "Email from Origin Energy"
}
```

Example:

```json
{
  "text": "You're free until <em id=\"dentist\">the dentist at 3:30</em>. <em id=\"bill\">The electricity bill</em> is due today. Dinner with Sam is tomorrow at 7, and <em id=\"storms\">storms</em> are likely Monday afternoon.",
  "priorities": {
    "dentist": { "title": "Dentist", "when": "2026-12-05T15:30", "context": "Check-up and clean with Dr Patel at Penrith Dental. Bring the health fund card.", "source": "Family calendar" },
    "bill": { "title": "Electricity bill", "when": "2026-12-05", "context": "$184.20 to Origin for September to November. The pay link is in their email from Tuesday.", "source": "Email from Origin Energy" },
    "storms": { "title": "Thunderstorms", "when": "2026-12-07T14:00", "context": "70% chance after 2pm, with possible hail. Worth bringing the outdoor cushions in the night before.", "source": "Bureau of Meteorology" }
  }
}
```

## Limits (rejected if broken)

| Rule | Limit |
|---|---|
| Paragraphs | Exactly one. No line breaks |
| Length | 60 words at most |
| Markup | Only `<em id="…">phrase</em>` |
| Priorities | At most 3. Every `<em id>` has an entry, every entry is marked once |
| `context` | 25 words at most |
| `when` | `YYYY-MM-DD` or `YYYY-MM-DDTHH:mm` |
| `urgent` | At most 2. `context` 25 words at most |

Warnings (published anyway, agent told): more than 5 sentences, a title
over 4 words, dashes or semicolons.

## Rules: the paragraph

1. **Catch the reader up in one glance.** Lead with what matters in the
   next few hours, then today, then the next few days.
2. **Short sentences, one idea each.** 3 to 5 sentences. No em dashes or
   semicolons. Use a full stop.
3. **Say what, not what to do.** No advice like "leave by 3:05" or "don't
   forget". If a tip is useful, it goes in that item's `context`.
4. Plain, direct wording. No filler ("Just a heads up"), no Markdown.
5. If the prose names a day or time, it must match the priority's `when`.
6. **Write for when it'll be read.** "Clears by 10am" is wrong by evening.
   The summary must be regenerated through the day.

## Rules: priorities

1. **Only what the reader must not miss**: something today, something due,
   weather that changes plans. Usually one to three. A quiet day can have
   none (`"priorities": {}`).
2. **The phrase reads naturally in the sentence.** It's dark text, not a
   label: "You're free until `<em id="dentist">`the dentist at 3:30`</em>`."
3. **`context` adds what the sentence doesn't say**: where, who, how
   much, what to bring, how sure the forecast is. Don't repeat the sentence.
4. `source` names where the detail came from, so the reader knows how much
   to trust it.

## Rules: urgent emails

The dashboard hides email in the evenings, at night and on days off
(`docs/layouts.md`). `urgent` is the only way an email reaches the screen
then, as a "Can't wait till morning" card.

1. **Only what can't wait until the next working morning**: a failed
   payment with a deadline tomorrow, a change to tonight's plans, a
   security alert that needs action now. Not bills due next week,
   newsletters or work mail.
2. Usually leave it out. At most 2.
3. `from` is the sender as the reader knows them. `context` says what's
   needed and by when, in one sentence.
4. Never put account numbers, balances or payslip details in it: the
   screen is in a shared space.
5. Drop it in the next summary once it's dealt with.

## Header count

The header's "You have N events" counts today's remaining events from the
calendar itself (`SummaryHeader.vue`), not from the summary.

## Dummy scenarios

`server/api/updates.get.ts` holds reference examples, shown while no agent
summary is published. Tap the scenario pill next to the heading, or use
`?summary=<name>`:

| Name | Exercises |
|---|---|
| `morning` | A normal day with three priorities. Default before 3pm |
| `evening` | Looking at tomorrow, two priorities, one urgent email. Default after 3pm |
| `quiet` | Nothing marked |
| `alert` | Severe weather leads |

An agent summary stored in an older format is ignored (`isSummary()`), so
the dummy shows until the agent publishes again.
