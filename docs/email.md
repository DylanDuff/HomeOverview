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
  change the dashboard ever makes is Mark as read (below).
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
- Each row is `EmailItem.vue`: initials avatar (`senderInitials()`),
  sender with an unread dot and compact time (`timeAgo(…, { compact: true })`),
  subject, a one-line preview, and "Also to <accounts>" for merged copies.
  Unread rows are full weight; read rows ("Latest" accounts) are dimmed and
  aren't counted in the header or group.
- Prototypes of the layouts considered (G was picked):
  `/mnt/project-files/email/prototypes/email-cards.html` in the project
  files.

## Long press actions

Long-pressing a message in the side panel (`EmailSection.vue`, handlers
from `useLongPress`, kept per message id) opens `EmailActions.vue` in a
`ControlOverlay`. It doesn't clash with the panel drag, which only starts
on the handle strip, or with page swipes and scrolling (a press that moves
over 10px is cancelled).

- **Mark as read** (unread messages only): `POST /api/email/read { id }` →
  `markEmailRead()`, once per unread copy so a merged message is read on
  every account. Logs in on its own short connection, `SELECT`s the
  folder read-write, checks UIDVALIDITY still matches the id, adds `\Seen`
  to that UID and logs out. The account's IDLE reports the change, and a
  refresh is queued anyway. The page marks it read straight away; the next
  live update settles it (an "Unread" account drops it).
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
| `POST /api/email/read` | `{ id }`: mark one message read on its server |
| `GET /api/email/hidden` | Hidden sender addresses |
| `POST /api/email/hidden` | `{ address, hidden }`: hide or show a sender again |

Types: `shared/types/email.ts`.

## Not yet

- OAuth (needed for Outlook.com, and an alternative to app passwords).
- Self-signed certificates (Proton Bridge).
- Opening a message from the dashboard.
