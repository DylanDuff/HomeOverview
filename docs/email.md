# Email (IMAP)

The dashboard's Email page (side panel) and the header's "N emails" come
from the household's IMAP accounts, synced live. Accounts are added in
Settings > Email and shared by every screen.

## Where the inbox comes from

Only the IMAP accounts. `server/utils/emailFeed.ts` `currentEmailFeed()`
merges every account's messages (`server/utils/imapSync.ts`), drops hidden
senders, merges copies of one message (below), sorts newest first and keeps 30. With no accounts the feed is
empty with `configured: false`, and the Email page says to add one.

Email is deliberately not on the MCP server: the old `set_emails` tool and
the agent-published list are gone, and `general_context` doesn't include the
inbox (agents use their own mail access).

## Setup

1. Generate a key and add it to the server's `.env`:

   ```bash
   openssl rand -hex 32   # NUXT_EMAIL_KEY=<output>
   ```

2. Restart the server (`pnpm start`).
3. Settings > Email > Add account. The server logs in and opens the folder
   before saving, so a wrong password or server shows up there.

Provider notes:

| Provider | Server | Notes |
| -------- | ------ | ----- |
| Gmail | `imap.gmail.com:993` | Needs 2-Step Verification and an app password. Filled in from a `@gmail.com` address. Google has signalled a move away from app passwords; if they stop working, OAuth is the fix (see Not yet). |
| iCloud | `imap.mail.me.com:993` | App-specific password from account.apple.com. The username is the full address. |
| Yahoo | `imap.mail.yahoo.com:993` | App password. |
| Fastmail | `imap.fastmail.com:993` | App password. |
| Outlook.com / Hotmail | n/a | Microsoft no longer accepts passwords over IMAP for personal accounts (OAuth only), so these won't log in. |
| Proton | Proton Bridge on the LAN | Bridge uses a self-signed certificate, which is rejected. Not supported yet. |

LAN hosts are allowed (unlike news feeds and link previews), since a home
mail server or bridge is a normal setup.

## Security

- `NUXT_EMAIL_KEY` also seals the Seerr API key ([seerr.md](seerr.md)).
- Passwords are encrypted with AES-256-GCM (`server/utils/secretBox.ts`)
  before they're written to `.data/config/email-accounts`. The key is
  derived from `NUXT_EMAIL_KEY`, which only exists in the server's
  environment, so a copied `.data` volume or backup doesn't expose them.
- Without `NUXT_EMAIL_KEY`, `/api/email/accounts` refuses to add or edit
  accounts (409) and Settings explains why.
- Changing the key makes saved passwords unreadable. Each account shows
  "The saved password can't be read" until its password is re-entered.
- Passwords never go back to the page: `GET /api/email/accounts` returns
  `EmailAccountView` (no password). Editing with a blank password keeps the
  saved one.
- The sync connection opens mailboxes read-only (IMAP `EXAMINE`). The only
  changes the dashboard makes are read / unread and Archive (below), each
  on its own short read-write connection.
- `security: 'starttls'` forces the upgrade (`doSTARTTLS: true`); it never
  falls back to plain text.

## Sync

`server/plugins/email.ts` starts one connection per saved account
(`startEmailSync()`), and adding, editing or removing an account restarts
or stops just that one.

- On connect: `EXAMINE <folder>`, then a read.
- A read: `UID SEARCH` (`UNSEEN` for "Unread", `ALL` for "Latest"), the
  newest 20 UIDs, `FETCH` envelope, flags, date and body structure, plus a
  preview of up to 200 characters from the first `text/plain` part (or
  `text/html`, stripped). Previews are cached per account, UIDVALIDITY and
  UID, so each message's body is downloaded once (max 4 KB plain, 16 KB
  HTML).
- Live: imapflow keeps the connection in IMAP IDLE. `exists`, `expunge`
  and `flags` events (new mail, deleted mail, read elsewhere) trigger a read
  after 1s of quiet. A poll every 5 minutes covers anything IDLE misses.
- After each read the merged list (all accounts, newest first, at most 30)
  is pushed as an `{ kind: 'emails', feed }` HomeUpdate on the live stream,
  only if it changed. `useEmailStore().applyEmails` swaps it in.
- Dropped or failed connections retry with 5s → 5min backoff. A rejected
  password retries every 5 minutes. Status (`connecting`, `connected`,
  `error` with a readable reason, last sync) shows under each account in
  Settings, which refreshes it every 10s.
- `/api/email` waits up to 5s for first syncs after a server start, so SSR
  doesn't render an empty inbox.

## Display

- Each `Email` has `id` (`<account id>:<UIDVALIDITY>:<UID>`), `account`
  (the name given in Settings) and `unread`.
- One message delivered to several accounts (same `Message-ID`) is one
  entry: `currentEmailFeed()` (`mergeCopies`) keeps it under the first of
  those accounts in Settings order and lists the others in `copies`
  (`{ id, account, unread }`). `unread` is true if any copy is unread, so
  the header counts it once. Messages without a `Message-ID` never merge.
- The feed also carries `accounts`: the account names in Settings order.
- `EmailSection.vue` groups by account when there are two or more: a
  header per account (name, a `--calendar-N` mark by position, "N new"),
  then its rows, or "Nothing new". One account renders a plain list.
- Each row is `EmailItem.vue`: avatar (`EmailAvatar.vue`, below),
  sender with an unread dot and compact time (`timeAgo(…, { compact: true })`),
  subject, a one-line preview, and "Also to <accounts>" for merged copies.
  Unread rows are full weight; read rows ("Latest" accounts) are dimmed and
  aren't counted in the header or group.
- Prototypes of the layouts considered (G was picked):
  `/mnt/project-files/email/prototypes/email-cards.html` in the project
  files.

## Sender logos

`EmailAvatar.vue` shows a bundled logo instead of initials for a few
well-known senders. Nothing from the email itself (no BIMI, no remote
images) is used.

- Logos: `public/sender-logos/<id>.svg`, square 48×48 with their own
  background (the avatar clips them round). Google's is its four-colour G,
  Apple, Cloudflare and Stripe use Simple Icons paths (CC0), Origin Energy is
  a drawn gradient orb approximating its mark. Replace a file to restyle.
- Matching: `SENDER_LOGOS` in `shared/utils/senderLogos.ts` maps an id to
  company domains; the sender's domain or any subdomain matches
  (`receipts@stripe.com`, `no-reply@accounts.google.com`). Never list a
  mail provider's personal domain (gmail.com, icloud.com).
- Spoofing: `server/utils/senderLogo.ts` gives the logo only when the
  topmost `Authentication-Results` header (added by the account's own mail
  server; lower ones arrive with the message) shows `dmarc=pass` for that
  company's domain or `dkim=pass` with its `header.d`. No header, no logo.
  The header is fetched with each read (`headers: ['authentication-results']`).
- Adding one: drop an SVG in `public/sender-logos/`, add its id and
  domains to `SENDER_LOGOS`.

## Reading a message

Tapping a row opens `EmailReader.vue` (in `app.vue`, beside `LinkPopover`),
built on the same `ReaderDialog` shell as the news reader. It holds a copy
of the message (`useEmailReader()`), because opening it marks it read and
an "Unread" account then drops it from the list while it's on screen.

- **Body**: `GET /api/email/body?id=` → `readEmailBody()` downloads the
  `text/plain` part (else `text/html`) over the account's sync connection
  with `BODY.PEEK`, so fetching alone never marks it read. Cached per id
  (50 bodies), since a message never changes. Up to 256 KB is read. The
  household's addresses (account usernames) are passed in to spot its
  own replies.
- **Thread** (`server/utils/emailBody.ts`): the message and the replies it
  quotes become a short chat (`EmailBody.messages`, oldest first, at most
  8, 12,000 characters, oldest dropped first). HTML is walked with
  linkedom into lines (never sent to the page), hidden preheaders and
  signature containers (`.gmail_signature`, `.moz-signature`…) dropped,
  and blockquotes written back as `>` lines so both formats parse the same
  way. Each level splits at the first reply header: `On … X <a@b> wrote:`
  (also wrapped over two lines, and a few other languages), Outlook's
  `From:` + `Sent:` block, `-----Original Message-----`, forwarded
  headers or a long `____` rule. The header gives the quoted message's
  author and date; the lines after it, with one `>` level removed (Outlook
  pastes the original unquoted), are the next level. Signatures (`-- `,
  "Sent from my iPhone", "Get Outlook for…") and stray `>` lines are cut
  from each level. Hard-wrapped plain text is rejoined (not into a list
  item). Each message is a list of `EmailBlock`s:
  - `paragraph`: spans `{ text, href?, label?, strong?, em? }` (links
    http(s) only, bare URLs linkified and shortened; `<b>`/`<strong>`
    and `<i>`/`<em>` kept). A short `Field:` leading a line (`Qty: 1`,
    `Order number: …`, not times or URLs) is split off as
    `{ label: true }`, shown in a lighter weight.
  - `heading`: a line from `<h1>`…`<h6>`.
  - `list`: runs of items, from `<ul>`/`<ol>` (walk writes `• ` / `1. `
    markers) or plain lines starting `- `, `* `, `• `, `1. `, `2) `.
    `ordered` and `start` from the first marker. An indented next line
    continues the item.
  - `table`: a data table only (`dataTable()`): no `role="presentation"`,
    no nested table, 2+ rows with text, 2 to 6 columns with text, cells
    under 160 characters, and most rows using two columns. Columns are
    placed by colspan, columns with no text (images, spacers) dropped, a
    `<th>` heading over a dropped column moved beside it. A row of `<th>`
    first is `header`. `numeric[column]` is true when every value looks
    like an amount (`$149.00`, `1,200`, `15%`): right aligned. Layout
    tables are still flattened into lines.
  - `rule`: a line drawn with characters (`-----`, `=====`, `─────`) or
    an `<hr>`; never first, last or doubled.

  While parsing, spans carry `heading`, `cell` and `header` (`Piece`) so
  the line model (quote levels, reply headers, signatures) stays the same
  for every block; `finish()` drops them.
- **Mine**: a quoted message whose address is one of the accounts'
  usernames is `mine`, as is a name-only Outlook header with a name seen
  on one of those. The newest message is the email's own sender.
- **Layout**: `EmailChatMessage.vue`, one bubble per message, its blocks
  as `<p>`, `<ul>`/`<ol>`, `<table>` (scrolls sideways when wide) and
  `<hr>`; `EmailText.vue` renders a run of spans. Theirs on the
  left with avatar (logo or initials), name and date; mine on the right
  labelled You (`--bubble-mine`, `--bubble-mine-edge`,
  `--on-bubble-mine`). The dialog opens scrolled to the bottom (newest).
  Text is rendered as Vue text nodes, never `v-html`. Links go through the
  link popover, which stacks above the email.
- **Speed**: the sync remembers each listed message's text part, so a body
  is one download; the page starts fetching on pointerdown on a row and
  keeps bodies for the session (`useEmailReader().loadBody`).
- **Actions**: Archive and Mark unread (labelled on wider screens, icons on
  phones) close the dialog on the tap; Close or Escape just closes it.
  Both go through `useEmailStore().edit()`, which updates the row
  optimistically and applies to every copy of a merged message. A failed
  edit re-reads the inbox (`refreshNuxtData()`) so the row shows the
  server's state.

## Editing a message

`POST /api/email/edit { id, edit }` → `editEmail()`, with `edit` one of
`read`, `unread`, `archive`. Logs in on its own short connection, `SELECT`s
the folder read-write, checks UIDVALIDITY still matches the id, then:

- `read` / `unread`: adds or removes `\Seen` on that UID.
- `archive`: moves it (`MOVE`, or copy + delete where unsupported) to the
  folder the server marks `\Archive` (iCloud, Fastmail, Yahoo), else
  Gmail's `\All` (All Mail: moving there only drops the Inbox label, which
  is Gmail's archive), else a folder named Archive. imapflow also guesses
  special-use from localised folder names. No such folder is a 409 that the
  reader shows.

The account's IDLE reports the change, and a refresh is queued anyway. The
page updates optimistically; the next live update settles it.

## Long press actions

Long-pressing a message in the side panel (`EmailSection.vue`, handlers
from `useLongPress`, kept per message id) opens `EmailActions.vue` in a
`ControlOverlay`. It doesn't clash with the panel drag, which only starts
on the handle strip, or with page swipes and scrolling (a press that moves
over 10px is cancelled).

- **Mark as read** (unread messages only): `edit: 'read'` (above), once per
  unread copy so a merged message is read on every account.
- **Hide this sender**: `POST /api/email/hidden { address, hidden: true }`.
  Addresses are stored lower case in `.data/config/email-hidden-senders`
  (`server/utils/emailSenders.ts`, max 200) and filtered out of the feed for
  every screen, including messages already there. The mailbox isn't
  touched. Settings > Email lists hidden senders with Show again.

## API

| Route | Does |
| ----- | ---- |
| `GET /api/email` | The current feed (see order above) |
| `GET /api/email/accounts` | `{ keyConfigured, accounts: EmailAccountView[] }` |
| `POST /api/email/accounts` | Add (`EmailAccountInput`, password required). Logs in first. Max 6. |
| `PUT /api/email/accounts/:id` | Edit. Blank password keeps the saved one. Logs in first. |
| `DELETE /api/email/accounts/:id` | Remove and drop its messages |
| `GET /api/email/body?id=` | One message's cleaned text (`EmailBody`) for the reader |
| `POST /api/email/edit` | `{ id, edit }`: `read`, `unread` or `archive` one message on its server |
| `GET /api/email/hidden` | Hidden sender addresses |
| `POST /api/email/hidden` | `{ address, hidden }`: hide or show a sender again |

Types: `shared/types/email.ts`.

## Not yet

- OAuth (needed for Outlook.com, and an alternative to app passwords).
- Self-signed certificates (Proton Bridge).
- Attachments and images in the reader (text only).
- Full threads: the reader shows what the newest message quotes, not
  messages it doesn't (other folders, Sent).
