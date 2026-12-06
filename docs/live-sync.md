# Live sync (Home Assistant → frame)

How lights, the TV, presence and to-do lists stay current on the wall frame,
and what keeps each hop from going quietly stale.

```
Home Assistant ──WebSocket──▶ Nitro server (haLive.ts) ──SSE──▶ frame (haLive.client.ts) ──▶ Pinia stores
```

## To-do lists

The frame's lists are whatever `todo.*` entities Home Assistant has. Today
that is `todo.shopping_list` (Shopping list integration) and `todo.to_do`
(Local To-do). Both live inside Home Assistant, so there is no upstream
polling: HA pushes a change the moment it happens.

- **Server:** one `todo/item/subscribe` per list. HA sends the full item list
  on subscribe and after every change, whoever made it (the frame, the MCP
  tools, the HA app, Assist). Lists that appear later are subscribed when
  their first `state_changed` arrives.
- **Frame:** each list arrives as a `{ kind: 'todo' }` `HomeUpdate` and
  replaces that list in `stores/todos.ts` (`applyList`).
- **Edits from the frame** (`addItem` / `completeItem` / `removeItem`) are
  optimistic, call `POST /api/todos`, then re-read `GET /api/todos` so the
  list converges even if the stream is down (real uids for new items, a
  rollback if HA refused). Complete and remove address items by **uid**,
  not summary, so duplicates ("Milk" twice) don't hit the wrong item.

If a polled integration is added later (CalDAV for iCloud Reminders, Google
Tasks, Todoist) its changes only reach HA on that integration's own poll,
typically every 15 minutes. The frame can't be fresher than HA itself.

## Only real changes

HA sends `state_changed` for attribute churn the page never shows (a TV's
play position, timestamps). `emit()` in `haLive.ts` compares the mapped
value (`Light`, `Device`, `MediaPlayerState`, `TodoList`, `Presence`) with
the one it already holds and drops an identical one, so open screens
don't wake up and re-render for nothing. With a simulated TV sending one
such change a second, the frame went from 22 updates in 20 s to none.
Mappers must build their objects with a stable key order (they do: object
literals), since the comparison is `JSON.stringify`.

## Keeping the pipe alive

| Hop | Failure | Recovery |
| --- | --- | --- |
| HA → server | Socket closes (HA restart, network) | `close` → reconnect with 1s→30s backoff, resubscribe everything |
| HA → server | Half-open socket: looks connected, delivers nothing | `ping` every 30s; no reply within 10s → drop and reconnect |
| Server → frame | Connection drops | EventSource retries by itself |
| Server → frame | Non-200 reply (502 during a redeploy) | EventSource gives up for good. Watchdog: no message (update or the 25s `ping`) for 60s → reopen |
| Server → frame | Half-open stream | Same watchdog |
| Frame asleep | Page frozen while the screen is off | On wake from off: reopen the stream and `refreshAll()` (REST refetch) |
| Frame backgrounded | WebView hidden | On `visibilitychange` → visible: reopen if stale |

Reopening the stream always resyncs: its first messages are a full snapshot
of what the server holds.

Constants: `HEARTBEAT_MS` / `HEARTBEAT_TIMEOUT_MS` in `server/utils/haLive.ts`,
`STALE_MS` / `WATCHDOG_MS` in `app/plugins/haLive.client.ts`, `KEEPALIVE_MS`
in `server/api/ha/stream.get.ts`. Keep `STALE_MS` comfortably above
`KEEPALIVE_MS`.
