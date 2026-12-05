import { isSidePageKey, type SidePageKey } from '#shared/utils/sidePages'

// Body: { order: SidePageKey[] }, the side panel's pages in display order.
// Pages left out go on the end, so a partial list can't hide one.
export default defineEventHandler(async (event): Promise<SidePageKey[]> => {
  const body = await readBody<{ order?: unknown }>(event)
  if (!Array.isArray(body?.order) || !body.order.every(isSidePageKey)) {
    throw createError({ statusCode: 400, message: 'Expected { order: page keys }' })
  }
  return await savePageOrder(body.order)
})
