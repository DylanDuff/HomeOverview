# Email (IMAP)

The dashboard's Email page (side panel) and the header's "N emails" come
from the household's IMAP accounts, synced live. Accounts are added in
Settings > Email and shared by every screen.

## Where the inbox comes from

`server/utils/emailFeed.ts` `currentEmailFeed()`, in order:

1. IMAP accounts (`server/utils/imapSync.ts`), when at least one is saved.
2. The list an agent published with MCP `set_emails` (`.data/agent/emails`).
3. Placeholder data, so a fresh install isn't blank.

While any IMAP account exists, `set_emails` is refused with a message
saying so.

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
- Mailboxes are opened read-only (IMAP `EXAMINE`), so the dashboard can't
  mark messages as read or change anything.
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

- Each `Email` from IMAP has `id`, `account` (the name given in Settings)
  and `unread`. The account name is shown only when more than one account
  contributes.
- Read messages ("Latest" accounts) render dimmed and aren't counted in the
  header; agent-published emails have no `unread` and always count.

## API

| Route | Does |
| ----- | ---- |
| `GET /api/email` | The current feed (see order above) |
| `GET /api/email/accounts` | `{ keyConfigured, accounts: EmailAccountView[] }` |
| `POST /api/email/accounts` | Add (`EmailAccountInput`, password required). Logs in first. Max 6. |
| `PUT /api/email/accounts/:id` | Edit. Blank password keeps the saved one. Logs in first. |
| `DELETE /api/email/accounts/:id` | Remove and drop its messages |

Types: `shared/types/email.ts`.

## Not yet

- OAuth (needed for Outlook.com, and an alternative to app passwords).
- Self-signed certificates (Proton Bridge).
- Opening a message, or marking it read, from the dashboard.
- Exposing the inbox to agents via `general_context`.
