# Reminders (Lists page)

The side panel's Lists page shows every Home Assistant `todo.*` entity
(today: Shopping list and To do) as a headed checklist.

## Components

- `TodoLists.vue`: one section per list (name + open count), rows, an add
  row, and the long-press menu. Teleports `TodoActions` to `body`.
- `TodoRow.vue`: one item. The whole row is the tap and long-press target.
  Shows the description (HA's `description`) under the summary and the due
  date on the right.
- `TodoAddRow.vue`: always-visible "Add to <list>" field. Enter or the tick
  button adds and keeps focus for the next item; Escape clears.
- `TodoActions.vue`: long-press menu (`ControlOverlay`): rename (HA
  `todo.update_item` with `rename`) and delete (`todo.remove_item`).

## Behaviour

- Tap ticks an item: it strikes through and completes after 1.5s
  (`LEAVE_DELAY_MS`). A second tap in that window undoes it, and nothing
  reaches HA. Pending ticks are flushed on unmount.
- Items with a due date sort first, soonest first; the rest keep HA's order
  (`byDueDate` in `app/utils/todoDue.ts`).
- Due labels (`dueLabel`): "2 days late" / "Yesterday" (tone `late`,
  `--danger`), "Today" / "Tomorrow" (`soon`), then weekday or "12 Dec".
  They use `useDateTime().now` so SSR and hydration agree.
- Checkboxes use `--radius-pill`, so they are round everywhere and square
  on Bauhaus. The ticked fill is `--accent` / `--on-accent`.

## Long press

`useLongPressMenu(onTap?)` (`app/composables/`) is shared with Email and
Seerr: `press(key)` returns the row's handlers, `openKey` is the row whose
menu is open. Key the menu, not the item, so it closes when the item leaves
the list. Todo keys are `"<entityId> <uid>"`.

## API

`GET /api/todos` returns `TodoList[]`: `entityId`, `name`, `supports`
(`dueDate`, `dueTime`, `description`: what the list's integration can
store) and `items`. Built by `toTodoList()` (`server/utils/haEntities.ts`),
shared with the live stream.

`POST /api/todos` `{ action: 'add' | 'complete' | 'rename' | 'remove',
entityId, item, rename? }`. `item` is the summary for `add`, else the uid.
It calls HA through `callTodoService()` (`server/utils/todos.ts`), which
the MCP todo tools share ([mcp.md](mcp.md#reminders-todo-tools)).
The store applies the change optimistically, then re-reads the lists.
