import type { HomeUpdate } from '#shared/types/home'

// Server-Sent Events feed of Home Assistant changes for the dashboard.
// Sends everything currently known on connect, then each change as an
// "update" event (see HomeUpdate). EventSource reconnects on its own.

const KEEPALIVE_MS = 25_000

export default defineEventHandler(async (event) => {
  // Reverse proxies (e.g. Coolify's) must not buffer the stream
  setResponseHeader(event, 'X-Accel-Buffering', 'no')

  const stream = createEventStream(event)
  const push = (update: HomeUpdate) => stream.push({ event: 'update', data: JSON.stringify(update) })

  for (const update of haSnapshot()) push(update)
  // Not HA state, but part of the snapshot so a waking frame catches up
  push({ kind: 'theme', theme: await getTheme() })
  push({ kind: 'themeColours', colours: await getThemeColours() })
  push({ kind: 'backdrop', photo: currentBackdrop() })
  push({ kind: 'pages', ...await getSidePages() })
  push({ kind: 'settingsButton', ...await getSettingsButton() })
  const seerr = currentSeerrFeed()
  if (seerr) push({ kind: 'seerr', feed: seerr })
  const arr = currentArrFeed()
  if (arr) push({ kind: 'arr', feed: arr })
  // Not part of HA's state, but a dashboard that was asleep may have missed a change
  // (skipped if HA is unreachable for the default layout). Not awaited: a
  // push waits for the client to read, which can't start until send() below.
  getPanelEntities().then(entities => push({ kind: 'panel', entities }), () => {})
  const unsubscribe = onHomeUpdate(push)
  const keepalive = setInterval(() => stream.push({ event: 'ping', data: '' }), KEEPALIVE_MS)

  stream.onClosed(async () => {
    unsubscribe()
    clearInterval(keepalive)
    await stream.close()
  })

  return stream.send()
})
